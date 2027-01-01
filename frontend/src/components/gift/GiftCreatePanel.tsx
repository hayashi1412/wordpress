"use client";

import { useState } from "react";
import {
  buildGiftShareText,
  copyGiftShareText,
  createSocialGift,
  openLineShare,
  shareGiftNative,
  type CreateSocialGiftResponse,
} from "@/lib/gifts";
import { getToken } from "@/lib/auth";
import type { FeedProduct } from "@/types/feed";

interface GiftCreatePanelProps {
  product: FeedProduct;
  open: boolean;
  onClose: () => void;
}

export function GiftCreatePanel({ product, open, onClose }: GiftCreatePanelProps) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateSocialGiftResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [lineHint, setLineHint] = useState(false);

  if (!open) return null;

  const resetAndClose = () => {
    setMessage("");
    setError(null);
    setCreated(null);
    setCopied(false);
    setLineHint(false);
    onClose();
  };

  const handleCreate = async () => {
    if (loading) return;
    if (!getToken()) {
      setError("ギフトを送るにはログインが必要です");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const gift = await createSocialGift(product.id, message);
      setCreated(gift);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ギフトリンクの作成に失敗しました");
    } finally {
      setLoading(false);
    }
  };

  const shareText = created
    ? buildGiftShareText(product.name, created.claim_url, created.message ?? message)
    : "";

  const isLocalUrl =
    created?.claim_url.includes("localhost") || created?.claim_url.includes("127.0.0.1");

  const handleLineShare = () => {
    if (!created) return;
    setError(null);
    openLineShare(shareText);
    setLineHint(true);
  };

  const handleNativeShare = async () => {
    if (!created) return;
    setError(null);
    try {
      const shared = await shareGiftNative(shareText, `${product.name} のギフト`);
      if (!shared) {
        await copyGiftShareText(shareText);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "共有に失敗しました");
    }
  };

  const handleCopy = async () => {
    if (!created) return;
    try {
      await copyGiftShareText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("クリップボードへのコピーに失敗しました");
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-label="閉じる"
        onClick={resetAndClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-create-title"
        className="relative z-10 w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-2xl sm:rounded-3xl sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#8B6D21]">ソーシャルギフト</p>
            <h2 id="gift-create-title" className="mt-1 text-lg font-bold text-zinc-900">
              {created ? "リンクを共有" : "メッセージ付きで贈る"}
            </h2>
            <p className="mt-1 text-sm text-zinc-700">{product.name}</p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-full border border-zinc-300 px-2.5 py-1 text-sm text-zinc-700 transition hover:bg-zinc-100"
            aria-label="閉じる"
          >
            ×
          </button>
        </div>

        {!created ? (
          <>
            <p className="mb-4 text-sm leading-relaxed text-zinc-700">
              相手の住所がわからなくても、リンクから配送先を入力してもらえます。任意のメッセージを添えて送れます。
            </p>
            <label className="mb-1 block text-xs font-medium text-zinc-700">メッセージ（任意）</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="お誕生日おめでとう！気に入ってくれたらうれしいです。"
              className="mb-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"
            />
            <p className="mb-4 text-right text-[10px] text-zinc-600">{message.length}/500</p>
            {error && (
              <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleCreate()}
              className="w-full rounded-full border border-[#8B6D21] bg-[#C9A962] py-3.5 text-base font-bold text-[#342707] transition hover:bg-[#D8BD76] disabled:opacity-50"
            >
              {loading ? "リンク作成中…" : "🎁 ギフトリンクを作成"}
            </button>
          </>
        ) : (
          <>
            <div className="mb-4 rounded-xl border border-[#C9A962]/25 bg-[#C9A962]/10 px-4 py-3 text-sm text-zinc-700">
              ギフトリンクを作成しました。LINE で送る場合は、開いた画面で送信先を選び、送信ボタンを押してください。
            </div>
            {isLocalUrl && (
              <p className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                リンクが localhost です。相手のスマホからは開けません。本番では .env の FRONTEND_URL
                を公開 URL に設定してください。
              </p>
            )}
            {lineHint && (
              <p className="mb-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700">
                LINE
                が開きました。トーク相手を選んで、画面下の送信ボタンを押すと届きます（自動送信はされません）。
              </p>
            )}
            {message.trim() || created.message ? (
              <p className="mb-3 whitespace-pre-wrap break-words rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900">
                {created.message ?? message}
              </p>
            ) : null}
            <p className="mb-4 break-all rounded-xl border border-zinc-200 bg-zinc-100 px-3 py-2 text-xs text-zinc-700">
              {created.claim_url}
            </p>
            {error && (
              <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleLineShare}
                className="w-full rounded-full bg-[#06C755] py-3 text-sm font-bold text-white"
              >
                LINEで送る
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="flex-1 rounded-full border border-zinc-200 py-3 text-sm font-semibold text-zinc-700"
                >
                  {copied ? "コピー済み" : "コピー"}
                </button>
                {typeof navigator !== "undefined" && "share" in navigator ? (
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="flex-1 rounded-full border border-zinc-200 py-3 text-sm font-semibold text-zinc-700"
                  >
                    その他
                  </button>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
