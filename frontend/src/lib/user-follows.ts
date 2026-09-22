import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export const USER_FOLLOW_UPDATED_EVENT = "nevers-user-follow-updated";

export interface UserFollowStatus {
  user_id: number;
  following: boolean;
  follower_count: number;
}

function notifyUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(USER_FOLLOW_UPDATED_EVENT));
}

async function parseFollowResponse(res: Response): Promise<UserFollowStatus> {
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
  return body as UserFollowStatus;
}

export async function fetchUserFollowStatus(userId: number): Promise<UserFollowStatus> {
  const res = await fetch(apiUrl(`/api/users/${encodeURIComponent(String(userId))}/follow`), {
    headers: { Accept: "application/json", ...authHeaders() },
  });
  return parseFollowResponse(res);
}

export async function followUser(userId: number): Promise<UserFollowStatus> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl(`/api/users/${encodeURIComponent(String(userId))}/follow`), {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const status = await parseFollowResponse(res);
  notifyUpdated();
  return status;
}

export async function unfollowUser(userId: number): Promise<UserFollowStatus> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl(`/api/users/${encodeURIComponent(String(userId))}/follow`), {
    method: "DELETE",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const status = await parseFollowResponse(res);
  notifyUpdated();
  return status;
}

export async function toggleUserFollow(
  userId: number,
  currentlyFollowing: boolean
): Promise<UserFollowStatus> {
  return currentlyFollowing ? unfollowUser(userId) : followUser(userId);
}
