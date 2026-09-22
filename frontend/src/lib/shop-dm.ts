import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface ShopDmMessage {
  id: number;
  sender_user_id: number;
  body: string;
  image_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  created_at: string;
  is_mine: boolean;
}

export interface ShopDmThread {
  conversation_id: number;
  shop_id: number;
  shop_name: string;
  buyer_user_id: number;
  viewer_user_id: number;
  messages: ShopDmMessage[];
}

function requireToken(): string {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");
  return token;
}

function dmPath(shopId: number, buyerUserId?: number): string {
  const base = `/api/shops/${encodeURIComponent(String(shopId))}/dm`;
  if (buyerUserId == null || buyerUserId < 1) return base;
  return `${base}?buyer_user_id=${encodeURIComponent(String(buyerUserId))}`;
}

async function parseDmError(res: Response): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  const detail =
    body &&
    typeof body === "object" &&
    "detail" in body &&
    typeof (body as { detail: unknown }).detail === "string"
      ? (body as { detail: string }).detail
      : `メッセージ操作に失敗しました（HTTP ${res.status}）`;
  throw new Error(detail);
}

export async function fetchShopDmThread(
  shopId: number,
  buyerUserId?: number
): Promise<ShopDmThread> {
  const token = requireToken();
  const res = await fetch(apiUrl(dmPath(shopId, buyerUserId)), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseDmError(res);
  return res.json() as Promise<ShopDmThread>;
}

export async function sendShopDmMessage(
  shopId: number,
  body: string,
  buyerUserId?: number
): Promise<ShopDmMessage> {
  const token = requireToken();
  const res = await fetch(apiUrl(dmPath(shopId, buyerUserId)), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) await parseDmError(res);
  return res.json() as Promise<ShopDmMessage>;
}

export async function sendShopDmMessageWithAttachment(
  shopId: number,
  body: string,
  file: File,
  buyerUserId?: number
): Promise<ShopDmMessage> {
  const token = requireToken();
  const formData = new FormData();
  formData.append("body", body.trim());
  formData.append("file", file);

  const base = `/api/shops/${encodeURIComponent(String(shopId))}/dm/media`;
  const qs =
    buyerUserId != null && buyerUserId >= 1
      ? `?buyer_user_id=${encodeURIComponent(String(buyerUserId))}`
      : "";

  const res = await fetch(apiUrl(`${base}${qs}`), {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!res.ok) await parseDmError(res);
  return res.json() as Promise<ShopDmMessage>;
}
