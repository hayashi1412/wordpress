"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { PageShell } from "@/components/layout/PageShell";
import { useNavVisibility } from "@/components/layout/NavVisibilityContext";
import {
  MessageAttachButton,
  MessageAttachmentBubble,
  MessageAttachmentPreview,
  isImageAttachmentFile,
} from "@/components/messages/MessageAttachments";
import { EVE_LABEL, EVE_USERNAME } from "@/lib/eve";
import { usePollWhenVisible } from "@/hooks/usePollWhenVisible";
import { getToken } from "@/lib/auth";
import {
  fetchShopDmThread,
  sendShopDmMessage,
  sendShopDmMessageWithAttachment,
  type ShopDmMessage,
} from "@/lib/shop-dm";

interface ShopMessageClientProps {
  shopId: number;
  buyerUserId?: number;
  userNicename?: string;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ja-JP", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ShopMessageClient({ shopId, buyerUserId, userNicename }: ShopMessageClientProps) {
  const shopPath = userNicename ? `/shop/${userNicename}` : `/shop/${shopId}`;
  const { setHidden } = useNavVisibility();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [shopName, setShopName] = useState("");
  const [messages, setMessages] = useState<ShopDmMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isSelfShopError = Boolean(error && error.includes("自分のショップ"));
  const composerDisabled = loading || hasToken === false || isSelfShopError;
  const canSend =
    (input.trim().length > 0 || attachmentFile !== null) &&
    !sending &&
    !composerDisabled;

  const scrollToBottom = useCallback(() => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const loadThread = useCallback(async (options?: { silent?: boolean }) => {
    if (!getToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }
    setHasToken(true);
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const thread = await fetchShopDmThread(shopId, buyerUserId);
      setShopName(thread.shop_name);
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
        setError(err instanceof Error ? err.message : "メッセージを読み込めませんでした");
      }
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  }, [shopId, buyerUserId]);

  const pollThread = useCallback(() => loadThread({ silent: true }), [loadThread]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  usePollWhenVisible(pollThread, 8000, hasToken === true);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
    };
  }, [attachmentPreview]);

  useEffect(() => {
    return () => {
      delete document.documentElement.dataset.keyboardOpen;
      setHidden(false);
    };
  }, [setHidden]);

  const setKeyboardOpen = useCallback(
    (open: boolean) => {
      if (open) {
        document.documentElement.dataset.keyboardOpen = "true";
      } else {
        delete document.documentElement.dataset.keyboardOpen;
      }
      setHidden(open);
      window.dispatchEvent(new Event("resize"));
    },
    [setHidden]
  );

  const clearAttachment = useCallback(() => {
    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
    setAttachmentFile(null);
    setAttachmentPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [attachmentPreview]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearAttachment();
    setAttachmentFile(file);
    if (isImageAttachmentFile(file)) {
      setAttachmentPreview(URL.createObjectURL(file));
    }
  };

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if ((!text && !attachmentFile) || sending || loading) return;

    setInput("");
    const fileToSend = attachmentFile;
    clearAttachment();
    setSending(true);
    setError(null);
    try {
      const sent = fileToSend
        ? await sendShopDmMessageWithAttachment(shopId, text, fileToSend, buyerUserId)
        : await sendShopDmMessage(shopId, text, buyerUserId);
      setMessages((prev) => [...prev, sent]);
      scrollToBottom();
    } catch (err) {
      setInput(text);
      if (fileToSend) {
        setAttachmentFile(fileToSend);
        if (isImageAttachmentFile(fileToSend)) {
          setAttachmentPreview(URL.createObjectURL(fileToSend));
        }
      }
      setError(err instanceof Error ? err.message : "送信に失敗しました");
    } finally {
      setSending(false);
    }
  }, [
    attachmentFile,
    buyerUserId,
    clearAttachment,
    input,
    loading,
    scrollToBottom,
    sending,
    shopId,
  ]);

  const composer = (
    <div className="space-y-2">
      {attachmentFile ? (
        <MessageAttachmentPreview
          file={attachmentFile}
          previewUrl={attachmentPreview}
          onClear={clearAttachment}
        />
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex gap-2"
      >
        <MessageAttachButton
          inputRef={fileInputRef}
          onChange={handleFilePick}
          disabled={composerDisabled || sending}
        />
        <input
          type="text"
          name="message"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => setKeyboardOpen(true)}
          onBlur={() => window.setTimeout(() => setKeyboardOpen(false), 200)}
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="off"
          placeholder={
            isSelfShopError
              ? "自分のショップには送信できません"
              : "メッセージを入力…"
          }
          disabled={composerDisabled}
          className="min-w-0 flex-1 rounded-full border border-zinc-200 bg-white px-4 py-3 text-base text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#C9A962]/60 disabled:bg-zinc-100 disabled:text-zinc-400"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="送信"
          className={
            canSend
              ? "shrink-0 rounded-full border border-[#C9A962] bg-[#C9A962] px-5 py-3 text-sm font-bold text-zinc-950 active:scale-95"
              : "shrink-0 rounded-full border border-zinc-200 bg-zinc-100 px-5 py-3 text-sm font-semibold text-zinc-400"
          }
        >
          送信
        </button>
      </form>
    </div>
  );

  const isEveChat =
    userNicename?.toLowerCase() === EVE_USERNAME ||
    shopName.toLowerCase() === "eve";

  if (hasToken === false) {
    return (
      <PageShell
        title="メッセージ"
        backHref={shopPath}
        variant="tab"
        layout="default"
      >
        <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
          <p className="text-sm text-zinc-400">メッセージを送るにはログインが必要です</p>
          <Link
            href="/account"
            className="rounded-full border border-[#C9A962]/45 bg-[#C9A962]/20 px-6 py-2.5 text-sm font-semibold text-[#A88632]"
          >
            ログイン
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title={isEveChat ? EVE_LABEL : shopName || "メッセージ"}
      subtitle={isEveChat ? `@${EVE_USERNAME}` : "ショップへの問い合わせ"}
      backHref={isEveChat ? "/account" : shopPath}
      variant="tab"
      layout="chat"
      stickyFooter={composer}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {error && (
          <p className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div
          ref={messagesRef}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain rounded-2xl border border-zinc-200 bg-zinc-50 p-4"
        >
          {loading ? (
            <p className="py-8 text-center text-sm text-zinc-500">読み込み中…</p>
          ) : messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              {isSelfShopError
                ? "自分のショップ宛てにはメッセージを送信できません。"
                : "まだメッセージはありません。出品者に質問を送ってみましょう。"}
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.is_mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.is_mine
                      ? "bg-[#C9A962]/25 text-zinc-900"
                      : "border border-zinc-200 bg-white text-zinc-800 shadow-sm"
                  }`}
                >
                  <span className="mb-1 block text-[10px] text-zinc-500">
                    {formatTime(msg.created_at)}
                  </span>
                  <MessageAttachmentBubble message={msg} />
                  {msg.body ? <span>{msg.body}</span> : null}
                </div>
              </div>
            ))
          )}
          {sending && (
            <p className="text-center text-xs text-zinc-500">送信中…</p>
          )}
        </div>
      </div>
    </PageShell>
  );
}
