import { apiUrl } from "@/lib/api-config";
import type { CreatorPost } from "@/lib/posts";

export interface ProductReview extends CreatorPost {
  author_name: string | null;
}

export interface ProductReviewList {
  items: ProductReview[];
  total: number;
  average_rating: number;
  review_count: number;
}

async function parseError(res: Response, fallback: string): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") throw new Error(detail);
  }
  throw new Error(`${fallback}（HTTP ${res.status}）`);
}

export async function fetchProductReviews(
  productId: number,
  params?: { skip?: number; limit?: number }
): Promise<ProductReviewList> {
  const search = new URLSearchParams();
  if (params?.skip) search.set("skip", String(params.skip));
  if (params?.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  const res = await fetch(
    apiUrl(`/api/products/${productId}/reviews${qs ? `?${qs}` : ""}`),
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) await parseError(res, "レビューの取得に失敗しました");
  return res.json() as Promise<ProductReviewList>;
}

export function reviewPostPath(productId: number): string {
  return `/post/new?review=1&product_id=${productId}`;
}
