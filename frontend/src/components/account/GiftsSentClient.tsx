"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  buildGiftShareText,
  copyGiftShareText,
  fetchSentSocialGifts,
  giftStatusLabel,
  openLineShare,
  type SocialGiftListItem,
} from "@/lib/gifts";
import { getToken } from "@/lib/auth";

function giftPagePath(claimUrl: string): string {
  try {
    const url = new URL(claimUrl);
    return url.pathname;
  } catch {
    const token = claimUrl.split("/").pop();
    return token ? `/gift/${token}` : "/account/gifts";
  }
}

export function GiftsSentClient() {
  const [items, setItems] = useState<SocialGiftListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!getToken()) {
      setError("ログインが必要です");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchSentSocialGifts());
    } catch (err) {
      setError(err instanceof Error ? err.message : "読み込みに失敗しました");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCopy = async (item: SocialGiftListItem) => {
    const text = buildGiftShareText(item.product_name, item.claim_url, item.message);
    try {
      await copyGiftShareText(text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError("クリップボードへのコピーに失敗しました");
    }
  };

  const handleLineShare = (item: SocialGiftListItem) => {
    const text = buildGiftShareText(item.product_name, item.claim_url, item.message);
    openLineShare(text);
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-zinc-500">送ったギフトを読み込み中…</p>;
  }

  if (error && items.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-rose-300">{error}</p>
        {!getToken() && (
          <Link href="/account" className="mt-3 inline-block text-sm text-[#C9A962] hover:underline">
            ログインへ
          </Link>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center py-14 text-center">
        <p className="text-4xl">🎁</p>
        <p className="mt-3 text-sm text-zinc-400">まだギフトを送っていません</p>
        <p className="mt-1 text-xs text-zinc-500">
          商品詳細から「ギフトリンクを作成」で、メッセージ付きリンクを送れます
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3"
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
              {item.product_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.product_image_url}
                  alt={item.product_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xl">🎁</div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900">{item.product_name}</p>
                  <p className="text-xs text-[#C9A962]">¥{item.product_price.toLocaleString()}</p>
                </div>
                <span className="shrink-0 rounded-full border border-zinc-200 px-2 py-0.5 text-[10px] text-zinc-400">
                  {giftStatusLabel(item.status)}
                </span>
              </div>
              {item.message ? (
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{item.message}</p>
              ) : null}
              {item.recipient_name ? (
                <p className="mt-1 text-xs text-zinc-500">受取人: {item.recipient_name}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {item.status === "pending_claim" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleLineShare(item)}
                      className="rounded-full bg-[#06C755] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      LINEで送る
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      className="rounded-full border border-zinc-200 px-3 py-1 text-[11px] text-zinc-500"
                    >
                      {copiedId === item.id ? "コピー済み" : "コピー"}
                    </button>
                  </>
                ) : null}
                <Link
                  href={giftPagePath(item.claim_url)}
                  className="rounded-full border border-[#C9A962]/30 px-3 py-1 text-[11px] text-[#A88632]"
                >
                  受取ページ
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
