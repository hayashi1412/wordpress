"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchUserMessageThread,
  sendUserMessage,
  type UserMessage,
} from "@/lib/user-messages";

interface UserMessageClientProps {
  peerUserId: number;
}

export function UserMessageClient({ peerUserId }: UserMessageClientProps) {
  const [messages, setMessages] = useState<UserMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const thread = await fetchUserMessageThread(peerUserId);
      setMessages(thread.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "読み込みに失敗しました");
    } finally {
      setLoading(false);
    }
  }, [peerUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const msg = await sendUserMessage(peerUserId, body);
      setMessages((prev) => [...prev, msg]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "送信に失敗しました");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-[60dvh] flex-col">
      <div className="mb-3 flex items-center gap-2">
        <Link href="/account/inbox" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← 受信トレイ
        </Link>
        <p className="text-sm font-medium text-zinc-100">ユーザー #{peerUserId}</p>
      </div>

      {error && (
        <p className="mb-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900/40 p-3">
        {loading ? (
          <p className="text-center text-sm text-zinc-500">読み込み中…</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-zinc-500">最初のメッセージを送りましょう</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.is_mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                  msg.is_mine
                    ? "bg-[#C9A962]/25 text-[#E8D5A3]"
                    : "bg-white/10 text-zinc-100"
                }`}
              >
                {msg.body}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={(e) => void handleSend(e)} className="mt-3 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="メッセージを入力"
          className="flex-1 rounded-full border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#C9A962]/40"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-full bg-[#C9A962]/30 px-4 py-2.5 text-sm font-semibold text-[#E8D5A3] disabled:opacity-50"
        >
          送信
        </button>
      </form>
    </div>
  );
}
