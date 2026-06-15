"use client";

import { useEffect, useState } from "react";
import {
  claimSocialGift,
  fetchSocialGiftPreview,
  type SocialGiftPreview,
} from "@/lib/gifts";

interface GiftClaimClientProps {
  token: string;
}

export function GiftClaimClient({ token }: GiftClaimClientProps) {
  const [preview, setPreview] = useState<SocialGiftPreview | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    void fetchSocialGiftPreview(token)
      .then(setPreview)
      .catch((err) => setError(err instanceof Error ? err.message : "読み込みに失敗しました"))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await claimSocialGift(token, recipientName, shippingAddress);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "受け取りに失敗しました");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-zinc-500">ギフト情報を読み込み中…</p>;
  }

  if (!preview) {
    return (
      <p className="py-12 text-center text-sm text-rose-300">
        {error ?? "ギフトが見つかりません"}
      </p>
    );
  }

  if (success || preview.claimed) {
    return (
      <div className="rounded-2xl border border-[#C9A962]/30 bg-[#C9A962]/10 p-6 text-center">
        <p className="text-lg font-semibold text-[#E8D5A3]">🎁 ギフト受け取り完了</p>
        <p className="mt-2 text-sm text-zinc-300">
          {success ?? "このギフトはすでに受け取り済みです。"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
        <p className="text-xs font-medium tracking-wider text-[#C9A962]">ソーシャルギフト</p>
        <h1 className="mt-1 text-xl font-bold text-zinc-100">{preview.product_name}</h1>
        <p className="mt-1 text-lg text-[#C9A962]">¥{preview.product_price.toLocaleString()}</p>
        {preview.message && (
          <p className="mt-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-300">
            {preview.message}
          </p>
        )}
      </div>

      <p className="text-sm text-zinc-400">
        住所を知らなくてもギフトを送れる仕組みです。受取人（あなた）が配送先を入力すると、送り主に通知されます。
      </p>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs text-zinc-500">お名前</label>
          <input
            required
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none focus:border-[#C9A962]/40"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">配送先住所</label>
          <textarea
            required
            rows={4}
            value={shippingAddress}
            onChange={(e) => setShippingAddress(e.target.value)}
            placeholder="郵便番号・都道府県・市区町村・番地・建物名"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none focus:border-[#C9A962]/40"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#C9A962]/30 py-3.5 text-base font-bold text-[#E8D5A3] disabled:opacity-50"
        >
          {submitting ? "送信中…" : "ギフトを受け取る"}
        </button>
      </form>
    </div>
  );
}
