"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { useNavVisibility } from "@/components/layout/NavVisibilityContext";

interface ChatMessage {
  id: string;
  role: "eve" | "user";
  text: string;
}

const GREETING: ChatMessage = {
  id: "greeting",
  role: "eve",
  text: "こんにちは、Eveです。商品のこと、コーディネート、ギフト選びなど、何でも聞いてくださいね。",
};

export function EveChatClient() {
  const { setHidden } = useNavVisibility();
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);

  const canSend = input.trim().length > 0 && !sending;

  const scrollToBottom = useCallback(() => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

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

  const sendMessage = useCallback(() => {
    const text = input.trim();
    if (!text || sending) return;

    setInput("");
    setSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text },
    ]);

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "eve",
          text: "ありがとうございます。Eveの本格チャットは準備中です。ショッピング画面で商品を探すか、マイページから出品もできます。",
        },
      ]);
      setSending(false);
      scrollToBottom();
    }, 600);
  }, [input, sending, scrollToBottom]);

  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        sendMessage();
      }}
      className="flex gap-2"
    >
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
        placeholder="メッセージを入力…"
        className="min-w-0 flex-1 rounded-full border border-white/20 bg-zinc-800 px-4 py-3 text-base text-zinc-100 outline-none focus:border-[#C9A962]/60"
      />
      <button
        type="button"
        onClick={sendMessage}
        aria-label="送信"
        className={
          canSend
            ? "shrink-0 rounded-full border border-[#C9A962] bg-[#C9A962] px-5 py-3 text-sm font-bold text-zinc-950 active:scale-95"
            : "shrink-0 rounded-full border border-white/20 bg-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-400"
        }
      >
        送信
      </button>
    </form>
  );

  return (
    <PageShell
      title="Eve"
      subtitle="AIスタイリスト"
      backHref="/account"
      variant="tab"
      layout="chat"
      stickyFooter={composer}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-[#C9A962]/25 bg-[#C9A962]/10 p-3">
          <div className="relative shrink-0">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C9A962] text-base font-bold text-zinc-950">
              E
            </span>
            <span className="absolute -top-0.5 -right-0.5 text-sm">💬</span>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#E8D5A3]">Eve</p>
            <p className="text-xs text-zinc-400">あなたのショッピングアシスタント</p>
          </div>
        </div>

        <div
          ref={messagesRef}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain rounded-2xl border border-white/10 bg-zinc-900/50 p-4"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#C9A962]/25 text-zinc-100"
                    : "border border-white/10 bg-zinc-800/80 text-zinc-300"
                }`}
              >
                {msg.role === "eve" && (
                  <span className="mb-1 block text-[10px] font-bold text-[#C9A962]">Eve</span>
                )}
                {msg.text}
              </div>
            </div>
          ))}
          {sending && (
            <p className="text-center text-xs text-zinc-500">Eveが入力中…</p>
          )}
        </div>
      </div>
    </PageShell>
  );
}
