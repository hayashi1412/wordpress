import type {
  CategoryItem,
  FeedProduct,
  FeedProductList,
  ShopItem,
  TagItem,
} from "@/types/feed";
import { apiUrl } from "@/lib/api-config";
import { authHeaders } from "@/lib/auth";
import { backendUrl, fetchBackend, PRODUCTS_CACHE_SECONDS } from "@/lib/api-backend";

export function isListableProduct(product: FeedProduct): boolean {
  const status = (product.status ?? "publish").trim().toLowerCase();
  return !["draft", "auto-draft", "trash", "pending", "private"].includes(status);
}

const CLIENT_FEED_CACHE_MS = 120_000;
const feedListCache = new Map<string, { expires: number; data: FeedProductList }>();
const staticFeedCache = new Map<string, { expires: number; data: unknown }>();

function feedPath(path: string): string {
  return apiUrl(path);
}

async function feedFetch<T>(path: string, options?: { noCache?: boolean }): Promise<T> {
  if (typeof window === "undefined") {
    if (options?.noCache) {
      const res = await fetch(backendUrl(path), {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      return res.json() as Promise<T>;
    }
    return fetchBackend<T>(path, PRODUCTS_CACHE_SECONDS);
  }

  if (!options?.noCache) {
    const hit = staticFeedCache.get(path);
    if (hit && hit.expires > Date.now()) {
      return hit.data as T;
    }
  }

  const res = await fetch(feedPath(path), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const data = (await res.json()) as T;
  if (!options?.noCache) {
    staticFeedCache.set(path, { expires: Date.now() + CLIENT_FEED_CACHE_MS, data });
  }
  return data;
}

export async function getFeedProducts(params?: {
  category?: string;
  q?: string;
  tag?: string;
  shop_id?: number;
  limit?: number;
  skip?: number;
  shuffle?: boolean;
  sort?: "recommended";
  following?: boolean;
}): Promise<FeedProductList> {
  const search = new URLSearchParams();
  if (params?.category) search.set("category", params.category);
  if (params?.q) search.set("q", params.q);
  if (params?.tag) search.set("tag", params.tag);
  if (params?.shop_id) search.set("shop_id", String(params.shop_id));
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.skip) search.set("skip", String(params.skip));
  if (params?.shuffle) search.set("shuffle", "true");
  if (params?.sort) search.set("sort", params.sort);
  if (params?.following) search.set("following", "true");
  const qs = search.toString();
  const path = `/api/products${qs ? `?${qs}` : ""}`;

  if (typeof window === "undefined") {
    if (params?.following) {
      throw new Error("フォローフィードはクライアント側でのみ取得できます");
    }
    return feedFetch<FeedProductList>(path);
  }

  if (!params?.following) {
    const cached = feedListCache.get(path);
    if (cached && cached.expires > Date.now()) {
      return cached.data;
    }
  }

  const res = await fetch(feedPath(path), {
    headers: {
      Accept: "application/json",
      ...(params?.following ? authHeaders() : {}),
    },
  });
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => ({}));
    const detail =
      body &&
      typeof body === "object" &&
      "detail" in body &&
      typeof (body as { detail: unknown }).detail === "string"
        ? (body as { detail: string }).detail
        : `API error: ${res.status}`;
    throw new Error(detail);
  }
  const data = (await res.json()) as FeedProductList;
  if (!params?.following) {
    feedListCache.set(path, { expires: Date.now() + CLIENT_FEED_CACHE_MS, data });
  }
  return data;
}

export async function getProduct(id: number): Promise<FeedProduct> {
  return feedFetch<FeedProduct>(`/api/products/${id}`);
}

export async function getRelatedProducts(
  productId: number,
  limit = 12
): Promise<FeedProductList> {
  return feedFetch<FeedProductList>(
    `/api/products/${productId}/related?limit=${limit}`
  );
}

export async function getCategories(): Promise<CategoryItem[]> {
  return feedFetch<CategoryItem[]>("/api/categories");
}

export async function getTags(): Promise<TagItem[]> {
  return feedFetch<TagItem[]>("/api/tags");
}

export async function getShop(shopId: number): Promise<ShopItem> {
  if (!Number.isFinite(shopId) || shopId < 1) {
    throw new Error(`Invalid shop id: ${shopId}`);
  }
  return feedFetch<ShopItem>(`/api/shops/${encodeURIComponent(String(shopId))}`);
}

export async function getShops(): Promise<ShopItem[]> {
  return feedFetch<ShopItem[]>("/api/shops");
}

export async function getProductSource(): Promise<string> {
  if (typeof window === "undefined") {
    const data = await fetchBackend<{ source: string }>("/api/source", 30);
    return data.source;
  }
  const res = await fetch(feedPath("/api/source"));
  if (!res.ok) return "unknown";
  const data = (await res.json()) as { source: string };
  return data.source;
}
