import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";
import type { FeedProductList } from "@/types/feed";

export interface UserProfileStats {
  listing_count: number;
  post_count: number;
  follower_count: number;
  following_count: number;
}

export interface UserProfile {
  user_id: number;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  stats: UserProfileStats;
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

export async function fetchMyProfile(): Promise<UserProfile> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/users/me/profile"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res, "プロフィールの取得に失敗しました");
  return res.json() as Promise<UserProfile>;
}

export async function uploadProfileAvatar(file: File): Promise<UserProfile> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const form = new FormData();
  form.append("file", file);

  const res = await fetch(apiUrl("/api/users/me/profile/avatar"), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) await parseError(res, "プロフィール画像のアップロードに失敗しました");
  return res.json() as Promise<UserProfile>;
}

export async function updateMyProfile(patch: {
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}): Promise<UserProfile> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/users/me/profile"), {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) await parseError(res, "プロフィールの更新に失敗しました");
  return res.json() as Promise<UserProfile>;
}

export const LISTINGS_UPDATED_EVENT = "listings-updated";

export async function fetchMyListings(): Promise<FeedProductList> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  let res: Response;
  try {
    res = await fetch(apiUrl("/api/users/me/listings?limit=60"), {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "APIサーバーに接続できません。バックエンド（:3001）の起動を確認してください。"
    );
  }
  if (!res.ok) await parseError(res, "出品一覧の取得に失敗しました");
  return res.json() as Promise<FeedProductList>;
}
