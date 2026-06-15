import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export const FOLLOW_UPDATED_EVENT = "nevers-follow-updated";

export interface ShopFollowStatus {
  shop_id: number;
  following: boolean;
  follower_count: number;
}

function notifyFollowUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(FOLLOW_UPDATED_EVENT));
}

async function parseFollowResponse(res: Response): Promise<ShopFollowStatus> {
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      body &&
      typeof body === "object" &&
      "detail" in body &&
      typeof (body as { detail: unknown }).detail === "string"
        ? (body as { detail: string }).detail
        : `フォロー操作に失敗しました（HTTP ${res.status}）`;
    throw new Error(detail);
  }
  return body as ShopFollowStatus;
}

export async function fetchShopFollowStatus(shopId: number): Promise<ShopFollowStatus> {
  const res = await fetch(apiUrl(`/api/shops/${encodeURIComponent(String(shopId))}/follow`), {
    headers: { Accept: "application/json", ...authHeaders() },
  });
  return parseFollowResponse(res);
}

export async function followShop(shopId: number): Promise<ShopFollowStatus> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl(`/api/shops/${encodeURIComponent(String(shopId))}/follow`), {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const status = await parseFollowResponse(res);
  notifyFollowUpdated();
  return status;
}

export async function unfollowShop(shopId: number): Promise<ShopFollowStatus> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl(`/api/shops/${encodeURIComponent(String(shopId))}/follow`), {
    method: "DELETE",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const status = await parseFollowResponse(res);
  notifyFollowUpdated();
  return status;
}

export async function toggleShopFollow(
  shopId: number,
  currentlyFollowing: boolean
): Promise<ShopFollowStatus> {
  return currentlyFollowing ? unfollowShop(shopId) : followShop(shopId);
}
