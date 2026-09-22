"use client";



import Link from "next/link";

import { useCallback, useEffect, useRef, useState } from "react";

import { usePollWhenVisible } from "@/hooks/usePollWhenVisible";

import {

  MessageAttachButton,

  MessageAttachmentBubble,

  MessageAttachmentPreview,

  isImageAttachmentFile,

} from "@/components/messages/MessageAttachments";

import {

  fetchUserMessageThread,

  sendUserMessage,

  sendUserMessageWithAttachment,

  type UserMessage,

} from "@/lib/user-messages";



interface UserMessageClientProps {

  peerUserId: number;

}



export function UserMessageClient({ peerUserId }: UserMessageClientProps) {

  const [messages, setMessages] = useState<UserMessage[]>([]);

  const [draft, setDraft] = useState("");

  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [sending, setSending] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);



  const load = useCallback(async (options?: { silent?: boolean }) => {

    if (!options?.silent) {

      setLoading(true);

    }

    setError(null);

    try {

      const thread = await fetchUserMessageThread(peerUserId);

      setMessages((prev) => {

        const next = thread.messages;

        if (

          prev.length === next.length &&

          prev.every((m, i) => m.id === next[i]?.id)

        ) {

          return prev;

        }

        return next;

      });

    } catch (err) {

      if (!options?.silent) {

        setError(err instanceof Error ? err.message : "読み込みに失敗しました");

      }

    } finally {

      if (!options?.silent) {

        setLoading(false);

      }

    }

  }, [peerUserId]);



  const poll = useCallback(() => load({ silent: true }), [load]);



  useEffect(() => {

    void load();

  }, [load]);



  usePollWhenVisible(poll, 8000);



  useEffect(() => {

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });

  }, [messages]);



  useEffect(() => {

    return () => {

      if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);

    };

  }, [attachmentPreview]);



  const clearAttachment = () => {

    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);

    setAttachmentFile(null);

    setAttachmentPreview(null);

    if (fileInputRef.current) fileInputRef.current.value = "";

  };



  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {

    const file = e.target.files?.[0];

    if (!file) return;

    clearAttachment();

    setAttachmentFile(file);

    if (isImageAttachmentFile(file)) {

      setAttachmentPreview(URL.createObjectURL(file));

    }

  };



  const handleSend = async (e: React.FormEvent) => {

    e.preventDefault();

    const body = draft.trim();

    if ((!body && !attachmentFile) || sending) return;

    setSending(true);

    setError(null);

    try {

      const msg = attachmentFile

        ? await sendUserMessageWithAttachment(peerUserId, body, attachmentFile)

        : await sendUserMessage(peerUserId, body);

      setMessages((prev) => [...prev, msg]);

      setDraft("");

      clearAttachment();

    } catch (err) {

      setError(err instanceof Error ? err.message : "送信に失敗しました");

    } finally {

      setSending(false);

    }

  };



  return (

    <div className="flex min-h-[60dvh] flex-col">

      <div className="mb-3 flex items-center gap-2">

        <Link href="/account/inbox" className="text-sm text-zinc-400 hover:text-zinc-700">

          ← 受信トレイ

        </Link>

        <p className="text-sm font-medium text-zinc-900">ユーザー #{peerUserId}</p>

      </div>



      {error && (

        <p className="mb-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">

          {error}

        </p>

      )}



      <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3">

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

                    ? "bg-[#C9A962]/25 text-[#A88632]"

                    : "bg-white/10 text-zinc-900"

                }`}

              >

                <MessageAttachmentBubble message={msg} />

                {msg.body ? <span>{msg.body}</span> : null}

              </div>

            </div>

          ))

        )}

        <div ref={bottomRef} />

      </div>



      {attachmentFile ? (

        <MessageAttachmentPreview

          file={attachmentFile}

          previewUrl={attachmentPreview}

          onClear={clearAttachment}

        />

      ) : null}



      <form onSubmit={(e) => void handleSend(e)} className="mt-3 flex gap-2">

        <MessageAttachButton

          inputRef={fileInputRef}

          onChange={handleFilePick}

          disabled={sending}

        />

        <input

          type="text"

          value={draft}

          onChange={(e) => setDraft(e.target.value)}

          placeholder="メッセージを入力"

          className="flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"

        />

        <button

          type="submit"

          disabled={sending || (!draft.trim() && !attachmentFile)}

          className="rounded-full bg-[#C9A962]/30 px-4 py-2.5 text-sm font-semibold text-[#A88632] disabled:opacity-50"

        >

          送信

        </button>

      </form>

    </div>

  );

}


