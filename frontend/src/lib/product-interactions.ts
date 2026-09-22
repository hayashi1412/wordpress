import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";
import type { FeedProductList } from "@/types/feed";

export interface ProductInteractionStats {
  product_id: number;
  like_count: number;
  share_count: number;
  view_count: number;
  liked_by_me: boolean;
}

export const INTERACTION_UPDATED_EVENT = "nevers-interaction-updated";

function notifyUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(INTERACTION_UPDATED_EVENT));
}

async function parseError(res: Response, fallback: string): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  const detail =
    body &&
    typeof body === "object" &&
    "detail" in body &&
    typeof (body as { detail: unknown }).detail === "string"
      ? (body as { detail: string }).detail
      : `${fallback}（HTTP ${res.status}）`;
  throw new Error(detail);
}

export async function fetchProductStats(
  productId: number
): Promise<ProductInteractionStats> {
  const res = await fetch(
    apiUrl(`/api/interactions/products/${encodeURIComponent(String(productId))}`),
    { headers: { Accept: "application/json", ...authHeaders() } }
  );
  if (!res.ok) await parseError(res, "いいね情報の取得に失敗しました");
  return res.json() as Promise<ProductInteractionStats>;
}

export async function fetchProductStatsBatch(
  productIds: number[]
): Promise<ProductInteractionStats[]> {
  if (productIds.length === 0) return [];
  const res = await fetch(apiUrl("/api/interactions/stats"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ product_ids: productIds }),
  });
  if (!res.ok) await parseError(res, "いいね情報の取得に失敗しました");
  const data = (await res.json()) as { items: ProductInteractionStats[] };
  return data.items;
}

export async function toggleProductLike(productId: number): Promise<ProductInteractionStats> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(
    apiUrl(`/api/interactions/products/${encodeURIComponent(String(productId))}/like`),
    {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) await parseError(res, "いいね操作に失敗しました");
  const data = (await res.json()) as { product_id: number; liked: boolean; like_count: number };
  notifyUpdated();
  return {
    product_id: data.product_id,
    like_count: data.like_count,
    share_count: 0,
    view_count: 0,
    liked_by_me: data.liked,
  };
}

export async function recordProductView(productId: number): Promise<number> {
  const res = await fetch(
    apiUrl(`/api/interactions/products/${encodeURIComponent(String(productId))}/view`),
    {
      method: "POST",
      headers: { Accept: "application/json", ...authHeaders() },
    }
  );
  if (!res.ok) await parseError(res, "閲覧数の記録に失敗しました");
  const data = (await res.json()) as { view_count: number };
  return data.view_count;
}

export async function recordProductShare(productId: number): Promise<number> {
  const res = await fetch(
    apiUrl(`/api/interactions/products/${encodeURIComponent(String(productId))}/share`),
    {
      method: "POST",
      headers: { Accept: "application/json", ...authHeaders() },
    }
  );
  if (!res.ok) await parseError(res, "シェア記録に失敗しました");
  const data = (await res.json()) as { share_count: number };
  notifyUpdated();
  return data.share_count;
}

export async function fetchLikedProducts(): Promise<FeedProductList> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/interactions/liked"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res, "いいね一覧の取得に失敗しました");
  return res.json() as Promise<FeedProductList>;
}

export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
