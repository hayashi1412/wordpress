import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface SocialGiftPreview {
  id: number;
  product_id: number;
  product_name: string;
  product_price: number;
  message: string | null;
  status: string;
  claimed: boolean;
}

export interface CreateSocialGiftResponse {
  id: number;
  claim_token: string;
  claim_url: string;
  product_name: string;
  status: string;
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

export async function createSocialGift(
  productId: number,
  message?: string
): Promise<CreateSocialGiftResponse> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/gifts"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ product_id: productId, message: message ?? null }),
  });
  if (!res.ok) await parseError(res, "ギフトの作成に失敗しました");
  return res.json() as Promise<CreateSocialGiftResponse>;
}

export async function fetchSocialGiftPreview(token: string): Promise<SocialGiftPreview> {
  const res = await fetch(apiUrl(`/api/gifts/claim/${encodeURIComponent(token)}`), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) await parseError(res, "ギフト情報の取得に失敗しました");
  return res.json() as Promise<SocialGiftPreview>;
}

export async function claimSocialGift(
  token: string,
  recipientName: string,
  shippingAddress: string
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch(apiUrl(`/api/gifts/claim/${encodeURIComponent(token)}`), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient_name: recipientName,
      shipping_address: shippingAddress,
    }),
  });
  if (!res.ok) await parseError(res, "ギフトの受け取りに失敗しました");
  return res.json() as Promise<{ ok: boolean; message: string }>;
}
