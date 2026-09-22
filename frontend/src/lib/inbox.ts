import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface InboxThread {
  kind: string;
  thread_id: number;
  peer_id: number;
  peer_label: string;
  peer_nicename: string | null;
  shop_id: number | null;
  shop_nicename: string | null;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

export interface InboxResponse {
  threads: InboxThread[];
  notifications_unread: number;
}

async function parseError(res: Response): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  const detail =
    body &&
    typeof body === "object" &&
    "detail" in body &&
    typeof (body as { detail: unknown }).detail === "string"
      ? (body as { detail: string }).detail
      : `受信トレイの取得に失敗しました（HTTP ${res.status}）`;
  throw new Error(detail);
}

export async function fetchInbox(): Promise<InboxResponse> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/inbox"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res);
  return res.json() as Promise<InboxResponse>;
}

export function inboxThreadHref(thread: InboxThread): string {
  if (thread.kind === "user") {
    return `/account/messages/${thread.peer_id}`;
  }
  if (thread.kind === "shop_seller" && thread.shop_id) {
    const shopSlug = thread.shop_nicename ?? String(thread.shop_id);
    return `/shop/${shopSlug}/message?buyer=${encodeURIComponent(String(thread.peer_id))}`;
  }
  const shopSlug = thread.peer_nicename ?? String(thread.peer_id);
  return `/shop/${shopSlug}/message`;
}
