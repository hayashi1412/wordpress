import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  payload_json: string | null;
  read_at: string | null;
  created_at: string;
  is_read: boolean;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  unread_count: number;
}

async function parseError(res: Response): Promise<never> {
  const body: unknown = await res.json().catch(() => ({}));
  const detail =
    body &&
    typeof body === "object" &&
    "detail" in body &&
    typeof (body as { detail: unknown }).detail === "string"
      ? (body as { detail: string }).detail
      : `通知の取得に失敗しました（HTTP ${res.status}）`;
  throw new Error(detail);
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const token = getToken();
  if (!token) return 0;

  const res = await fetch(apiUrl("/api/notifications/unread-count"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return 0;
  const data = (await res.json()) as { unread_count: number };
  return data.unread_count ?? 0;
}

export async function fetchNotifications(): Promise<NotificationListResponse> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/notifications"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res);
  return res.json() as Promise<NotificationListResponse>;
}

export async function markNotificationsRead(notificationIds: number[] = []): Promise<number> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(apiUrl("/api/notifications/read"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ notification_ids: notificationIds }),
  });
  if (!res.ok) await parseError(res);
  const data = (await res.json()) as { marked: number };
  return data.marked;
}
