import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface SocialGiftPreview {
  id: number;
  product_id: number;
  product_name: string;
  product_price: number;
  product_image_url: string | null;
  message: string | null;
  status: string;
  sender_display_name: string | null;
  claimed: boolean;
}

export interface CreateSocialGiftResponse {
  id: number;
  claim_token: string;
  claim_url: string;
  product_name: string;
  status: string;
  message: string | null;
}

export interface SocialGiftListItem {
  id: number;
  product_id: number;
  product_name: string;
  product_price: number;
  product_image_url: string | null;
  message: string | null;
  status: string;
  claim_url: string;
  recipient_name: string | null;
  created_at: string;
  claimed_at: string | null;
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

export function buildGiftShareText(
  productName: string,
  claimUrl: string,
  message?: string | null
): string {
  const lines = [
    message?.trim() ? message.trim() : null,
    `${productName} のギフトです。住所を知らなくても受け取れます。`,
    claimUrl,
  ].filter(Boolean);
  return lines.join("\n\n");
}

/** LINE にメッセージ本文（URL含む）を下書き状態で開く */
export function buildLineShareUrl(text: string): string {
  return `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
}

export function openLineShare(text: string): void {
  const url = buildLineShareUrl(text);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** Web Share API は text と url を同時に渡すと LINE 等で空になることがある */
export async function shareGiftNative(text: string, title: string): Promise<boolean> {
  if (!navigator.share) return false;
  await navigator.share({ title, text });
  return true;
}

export async function copyGiftShareText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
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
    body: JSON.stringify({
      product_id: productId,
      message: message?.trim() || null,
      frontend_url:
        typeof window !== "undefined" ? window.location.origin : null,
    }),
  });
  if (!res.ok) await parseError(res, "ギフトの作成に失敗しました");
  return res.json() as Promise<CreateSocialGiftResponse>;
}

export async function fetchSentSocialGifts(): Promise<SocialGiftListItem[]> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/gifts/sent"), {
    headers: {
      Accept: "application/json",
      ...authHeaders(),
    },
  });
  if (!res.ok) await parseError(res, "送ったギフトの取得に失敗しました");
  const body = (await res.json()) as { items: SocialGiftListItem[] };
  return body.items;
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
  postalCode: string,
  addressRegion: string,
  addressDetail: string
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch(apiUrl(`/api/gifts/claim/${encodeURIComponent(token)}`), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient_name: recipientName,
      postal_code: postalCode.replace(/\D/g, ""),
      address_region: addressRegion,
      address_detail: addressDetail,
    }),
  });
  if (!res.ok) await parseError(res, "ギフトの受け取りに失敗しました");
  return res.json() as Promise<{ ok: boolean; message: string }>;
}

export function giftStatusLabel(status: string): string {
  switch (status) {
    case "pending_claim":
      return "受取待ち";
    case "address_received":
      return "受取済み";
    case "cancelled":
      return "キャンセル";
    default:
      return status;
  }
}
