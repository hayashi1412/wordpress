import { authHeaders, getToken } from "@/lib/auth";
import { apiUrl } from "@/lib/api-config";

export interface UserMessage {
  id: number;
  sender_user_id: number;
  body: string;
  image_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  created_at: string;
  is_mine: boolean;
}

export interface UserMessageThread {
  conversation_id: number;
  peer_user_id: number;
  viewer_user_id: number;
  messages: UserMessage[];
}

async function parseError(res: Response): Promise<never> {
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

export async function fetchUserMessageThread(peerUserId: number): Promise<UserMessageThread> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(
    apiUrl(`/api/user-messages/${encodeURIComponent(String(peerUserId))}`),
    { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) await parseError(res);
  return res.json() as Promise<UserMessageThread>;
}

export async function sendUserMessage(
  peerUserId: number,
  body: string
): Promise<UserMessage> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const res = await fetch(
    apiUrl(`/api/user-messages/${encodeURIComponent(String(peerUserId))}`),
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ body }),
    }
  );
  if (!res.ok) await parseError(res);
  return res.json() as Promise<UserMessage>;
}

export async function sendUserMessageWithAttachment(
  peerUserId: number,
  body: string,
  file?: File | null
): Promise<UserMessage> {
  const token = getToken();
  if (!token) throw new Error("ログインが必要です");

  const formData = new FormData();
  formData.append("body", body.trim());
  if (file) formData.append("file", file);

  const res = await fetch(
    apiUrl(`/api/user-messages/${encodeURIComponent(String(peerUserId))}/media`),
    {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      body: formData,
    }
  );
  if (!res.ok) await parseError(res);
  return res.json() as Promise<UserMessage>;
}

/** @deprecated sendUserMessageWithAttachment を使用 */
export const sendUserMessageWithImage = sendUserMessageWithAttachment;
