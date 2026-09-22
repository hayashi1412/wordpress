import { getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface ProductUploadResult {
  ok: boolean;
  product_id: number;
  title: string;
  status: string;
  message: string;
  media_id?: number | null;
  media_url?: string | null;
}

export interface MyListingDraft {
  product_id: number;
  title: string;
  price: number;
  shipping_fee: number;
  description: string;
  category_id: number | null;
  tags: string[];
  status: string;
  image_urls: string[];
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");
  return { Authorization: `Bearer ${token}` };
}

async function parseError(res: Response, fallback: string): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") throw new Error(detail);
    if (Array.isArray(detail)) {
      const msgs = detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item
            ? String((item as { msg: string }).msg)
            : null
        )
        .filter(Boolean);
      if (msgs.length) throw new Error(msgs.join(" / "));
    }
  }
  throw new Error(`${fallback}（HTTP ${res.status}）`);
}

export type MyListing = MyListingDraft;

export async function fetchMyListing(productId: number): Promise<MyListing> {
  const res = await fetch(apiUrl(`/api/products/mine/${productId}`), {
    headers: { Accept: "application/json", ...authHeaders() },
  });
  if (!res.ok) await parseError(res, "商品の読み込みに失敗しました");
  return res.json() as Promise<MyListing>;
}

/** @deprecated fetchMyListing を使用 */
export const fetchMyListingDraft = fetchMyListing;

export interface ProductDeleteResult {
  ok: boolean;
  product_id: number;
  message: string;
}

export async function deleteMyListing(productId: number): Promise<ProductDeleteResult> {
  const res = await fetch(apiUrl(`/api/products/mine/${productId}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...authHeaders() },
  });
  if (!res.ok) await parseError(res, "削除に失敗しました");
  return res.json() as Promise<ProductDeleteResult>;
}

export async function uploadListing(formData: FormData): Promise<ProductUploadResult> {
  const res = await fetch(apiUrl("/api/products/upload"), {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) await parseError(res, "保存に失敗しました");
  return res.json() as Promise<ProductUploadResult>;
}
