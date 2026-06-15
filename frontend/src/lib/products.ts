import type {
  CategoryItem,
  FeedProduct,
  FeedProductList,
  ShopItem,
  TagItem,
} from "@/types/feed";
import { apiUrl } from "@/lib/api-config";
import { backendUrl, fetchBackend, PRODUCTS_CACHE_SECONDS } from "@/lib/api-backend";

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
  const res = await fetch(feedPath(path), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json() as Promise<T>;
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
  const qs = search.toString();

  return feedFetch<FeedProductList>(`/api/products${qs ? `?${qs}` : ""}`, {
    noCache: params?.shuffle,
  });
}

export async function getProduct(id: number): Promise<FeedProduct> {
  return feedFetch<FeedProduct>(`/api/products/${id}`);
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
