import type { CategoryItem, FeedProduct, FeedProductList } from "@/types/feed";
import { apiUrl } from "@/lib/api-config";
import { fetchBackend, PRODUCTS_CACHE_SECONDS } from "@/lib/api-backend";

function feedPath(path: string): string {
  return apiUrl(path);
}

async function feedFetch<T>(path: string): Promise<T> {
  if (typeof window === "undefined") {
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
  limit?: number;
  skip?: number;
}): Promise<FeedProductList> {
  const search = new URLSearchParams();
  if (params?.category) search.set("category", params.category);
  if (params?.q) search.set("q", params.q);
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.skip) search.set("skip", String(params.skip));
  const qs = search.toString();

  return feedFetch<FeedProductList>(`/api/products${qs ? `?${qs}` : ""}`);
}

export async function getProduct(id: number): Promise<FeedProduct> {
  return feedFetch<FeedProduct>(`/api/products/${id}`);
}

export async function getCategories(): Promise<CategoryItem[]> {
  return feedFetch<CategoryItem[]>("/api/categories");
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
