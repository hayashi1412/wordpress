"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePollWhenVisible } from "@/hooks/usePollWhenVisible";
import { fetchInbox, inboxThreadHref, type InboxThread } from "@/lib/inbox";
import {
  fetchNotifications,
  markNotificationsRead,
  type NotificationItem,
} from "@/lib/notifications";

type InboxTab = "messages" | "notifications";

function formatTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function InboxClient() {
  const [tab, setTab] = useState<InboxTab>("messages");
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const [inbox, notif] = await Promise.all([fetchInbox(), fetchNotifications()]);
      setThreads(inbox.threads);
      setNotifications(notif.items);
      setUnreadNotifications(notif.unread_count);
    } catch (err) {
      if (!options?.silent) {
        setError(err instanceof Error ? err.message : "読み込みに失敗しました");
      }
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  }, []);

  const pollInbox = useCallback(() => load({ silent: true }), [load]);

  useEffect(() => {
    void load();
  }, [load]);

  usePollWhenVisible(pollInbox, 5000, tab === "messages");

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "既読処理に失敗しました");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("messages")}
          className={`flex-1 rounded-full py-2.5 text-xs font-semibold ${
            tab === "messages"
              ? "bg-[#C9A962]/20 text-[#A88632]"
              : "border border-zinc-200 text-zinc-400"
          }`}
        >
          メッセージ
        </button>
        <button
          type="button"
          onClick={() => setTab("notifications")}
          className={`relative flex-1 rounded-full py-2.5 text-xs font-semibold ${
            tab === "notifications"
              ? "bg-[#C9A962]/20 text-[#A88632]"
              : "border border-zinc-200 text-zinc-400"
          }`}
        >
          通知
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">
              {unreadNotifications > 99 ? "99+" : unreadNotifications}
            </span>
          )}
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-zinc-500">読み込み中…</p>
      ) : tab === "messages" ? (
        threads.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-500">メッセージはまだありません</p>
        ) : (
          <ul className="divide-y divide-white/10 rounded-2xl border border-zinc-200 overflow-hidden">
            {threads.map((thread) => (
              <li key={`${thread.kind}-${thread.thread_id}`}>
                <Link
                  href={inboxThreadHref(thread)}
                  className="flex items-start gap-3 px-4 py-3 transition hover:bg-zinc-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">{thread.peer_label}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {thread.last_message ?? "（メッセージなし）"}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-zinc-500">
                    {formatTime(thread.last_message_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          {notifications.length > 0 && unreadNotifications > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="text-xs font-medium text-[#C9A962] hover:underline"
            >
              すべて既読にする
            </button>
          )}
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">通知はありません</p>
          ) : (
            <ul className="divide-y divide-white/10 rounded-2xl border border-zinc-200 overflow-hidden">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={`px-4 py-3 ${item.is_read ? "opacity-70" : "bg-white/[0.03]"}`}
                >
                  <p className="text-sm font-medium text-zinc-900">{item.title}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">{item.body}</p>
                  <p className="mt-1 text-[10px] text-zinc-500">{formatTime(item.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
