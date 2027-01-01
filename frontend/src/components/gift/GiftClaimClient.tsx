"use client";

import { useEffect, useState } from "react";
import {
  claimSocialGift,
  fetchSocialGiftPreview,
  type SocialGiftPreview,
} from "@/lib/gifts";
import {
  formatPostalCodeInput,
  lookupPostalCodeRegion,
  postalCodeDigits,
} from "@/lib/postal-code";

interface GiftClaimClientProps {
  token: string;
}

export function GiftClaimClient({ token }: GiftClaimClientProps) {
  const [preview, setPreview] = useState<SocialGiftPreview | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [addressRegion, setAddressRegion] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupHint, setLookupHint] = useState<string | null>(null);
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

  useEffect(() => {
    const digits = postalCodeDigits(postalCode);
    if (digits.length !== 7) {
      setLookupHint(null);
      return;
    }

    let cancelled = false;
    setLookupLoading(true);
    setLookupHint(null);

    void lookupPostalCodeRegion(digits)
      .then((region) => {
        if (cancelled) return;
        if (region) {
          setAddressRegion(region);
          setLookupHint("住所を自動入力しました。番地・建物名を追記してください。");
        } else {
          setLookupHint("該当する住所が見つかりませんでした。住所を手入力してください。");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLookupHint(
            err instanceof Error ? err.message : "住所の自動入力に失敗しました"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLookupLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [postalCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (postalCodeDigits(postalCode).length !== 7) {
      setError("郵便番号は7桁で入力してください");
      return;
    }
    if (!addressRegion.trim()) {
      setError("住所（都道府県・市区町村）を入力してください");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await claimSocialGift(
        token,
        recipientName,
        postalCode,
        addressRegion,
        addressDetail
      );
      setSuccess(result.message);
      setPreview((prev) => (prev ? { ...prev, claimed: true } : prev));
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
        <p className="text-lg font-semibold text-[#A88632]">🎁 ギフト受け取り完了</p>
        <p className="mt-2 text-sm text-zinc-500">
          {success ?? "このギフトはすでに受け取り済みです。"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50">
        {preview.product_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.product_image_url}
            alt={preview.product_name}
            className="aspect-[4/3] w-full object-cover"
          />
        ) : null}
        <div className="p-5">
          <p className="text-xs font-medium tracking-wider text-[#C9A962]">ソーシャルギフト</p>
          {preview.sender_display_name ? (
            <p className="mt-1 text-sm text-zinc-400">
              {preview.sender_display_name} さんからのギフト
            </p>
          ) : null}
          <h1 className="mt-1 text-xl font-bold text-zinc-900">{preview.product_name}</h1>
          <p className="mt-1 text-lg text-[#C9A962]">¥{preview.product_price.toLocaleString()}</p>
          {preview.message && (
            <p className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-zinc-200 bg-white px-3 py-3 text-sm leading-relaxed text-zinc-900">
              {preview.message}
            </p>
          )}
        </div>
      </div>

      <p className="text-sm text-zinc-400">
        住所を知らなくてもギフトを送れる仕組みです。郵便番号を入力すると住所が自動で入ります。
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
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-500">郵便番号</label>
          <input
            required
            inputMode="numeric"
            autoComplete="postal-code"
            value={postalCode}
            onChange={(e) => setPostalCode(formatPostalCodeInput(e.target.value))}
            placeholder="123-4567"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"
          />
          {lookupLoading ? (
            <p className="mt-1 text-xs text-zinc-500">住所を検索中…</p>
          ) : lookupHint ? (
            <p className="mt-1 text-xs text-zinc-500">{lookupHint}</p>
          ) : null}
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-500">住所（都道府県・市区町村）</label>
          <input
            required
            value={addressRegion}
            onChange={(e) => setAddressRegion(e.target.value)}
            placeholder="東京都千代田区千代田"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-500">番地・建物名</label>
          <input
            required
            value={addressDetail}
            onChange={(e) => setAddressDetail(e.target.value)}
            placeholder="1-2-3 マンション名 101号室"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/40"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || lookupLoading}
          className="w-full rounded-full bg-[#C9A962]/30 py-3.5 text-base font-bold text-[#A88632] disabled:opacity-50"
        >
          {submitting ? "送信中…" : "ギフトを受け取る"}
        </button>
      </form>
    </div>
  );
}
