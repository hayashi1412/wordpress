import { getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface CreatorPost {
  id: number;
  user_id: number;
  caption: string | null;
  theme: string | null;
  product_id: number | null;
  rating: number | null;
  image_urls: string[];
  video_url: string | null;
  thumbnail_url: string | null;
  tags: string[];
  is_published?: boolean;
  created_at: string;
}

export interface CreatorPostList {
  items: CreatorPost[];
  total: number;
}

export interface CreatorPostDetail extends CreatorPost {
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
}

export interface CreatorPostComment {
  id: number;
  post_id: number;
  user_id: number;
  author_name: string | null;
  body: string;
  created_at: string;
}

export interface CreatorPostCommentList {
  items: CreatorPostComment[];
  total: number;
}

export interface TogglePostLikeResult {
  post_id: number;
  like_count: number;
  liked_by_me: boolean;
}

export const POSTS_UPDATED_EVENT = "posts-updated";

export function isListablePost(post: CreatorPost): boolean {
  return post.is_published !== false;
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");
  return { Authorization: `Bearer ${token}` };
}

function optionalAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseError(res: Response, fallback: string): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") throw new Error(detail);
  }
  throw new Error(`${fallback}（HTTP ${res.status}）`);
}

export async function fetchMyPosts(): Promise<CreatorPostList> {
  const res = await fetch(apiUrl("/api/posts/me"), {
    headers: { Accept: "application/json", ...authHeaders() },
  });
  if (!res.ok) await parseError(res, "投稿一覧の取得に失敗しました");
  return res.json() as Promise<CreatorPostList>;
}

export async function fetchPostsByTag(
  tag: string,
  params?: { skip?: number; limit?: number }
): Promise<CreatorPostList> {
  const search = new URLSearchParams();
  search.set("tag", tag);
  if (params?.skip) search.set("skip", String(params.skip));
  if (params?.limit) search.set("limit", String(params.limit));
  const res = await fetch(apiUrl(`/api/posts?${search}`), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) await parseError(res, "投稿一覧の取得に失敗しました");
  return res.json() as Promise<CreatorPostList>;
}

export async function createPost(formData: FormData): Promise<CreatorPost> {
  const res = await fetch(apiUrl("/api/posts"), {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) await parseError(res, "投稿に失敗しました");
  const data = (await res.json()) as { post: CreatorPost };
  window.dispatchEvent(new CustomEvent(POSTS_UPDATED_EVENT, { detail: { postId: data.post.id } }));
  return data.post;
}

export async function fetchPostDetail(postId: number): Promise<CreatorPostDetail> {
  const res = await fetch(apiUrl(`/api/posts/${postId}`), {
    headers: { Accept: "application/json", ...optionalAuthHeaders() },
  });
  if (!res.ok) await parseError(res, "投稿の取得に失敗しました");
  return res.json() as Promise<CreatorPostDetail>;
}

export async function fetchPostComments(postId: number): Promise<CreatorPostCommentList> {
  const res = await fetch(apiUrl(`/api/posts/${postId}/comments`), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) await parseError(res, "コメントの取得に失敗しました");
  return res.json() as Promise<CreatorPostCommentList>;
}

export async function togglePostLike(postId: number): Promise<TogglePostLikeResult> {
  const res = await fetch(apiUrl(`/api/posts/${postId}/like`), {
    method: "POST",
    headers: { Accept: "application/json", ...authHeaders() },
  });
  if (!res.ok) await parseError(res, "いいねに失敗しました");
  return res.json() as Promise<TogglePostLikeResult>;
}

export async function createPostComment(
  postId: number,
  body: string
): Promise<CreatorPostComment> {
  const res = await fetch(apiUrl(`/api/posts/${postId}/comments`), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) await parseError(res, "コメントの投稿に失敗しました");
  const data = (await res.json()) as { comment: CreatorPostComment };
  return data.comment;
}

export async function deleteMyPost(postId: number): Promise<void> {
  const res = await fetch(apiUrl(`/api/posts/${postId}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...authHeaders() },
  });
  if (!res.ok) await parseError(res, "投稿の削除に失敗しました");
  window.dispatchEvent(
    new CustomEvent(POSTS_UPDATED_EVENT, { detail: { postId, deleted: true } })
  );
}

export function postThumbnail(post: CreatorPost): string | null {
  return post.thumbnail_url ?? post.image_urls[0] ?? post.video_url;
}
