"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getToken } from "@/lib/auth";
import { getFeedProducts } from "@/lib/products";
import { VideoFeed } from "@/components/feed/VideoFeed";
import type { FeedMode } from "@/types/feed";
import type { FeedProduct } from "@/types/feed";

export type { FeedMode };

interface HomeFeedClientProps {
  initialProducts: FeedProduct[];
  total: number;
}

export function HomeFeedClient({ initialProducts, total }: HomeFeedClientProps) {
  const [mode, setMode] = useState<FeedMode>("recommended");
  const [products, setProducts] = useState(initialProducts);
  const [feedTotal, setFeedTotal] = useState(total);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMode = useCallback(async (nextMode: FeedMode) => {
    if (nextMode === "recommended") {
      setProducts(initialProducts);
      setFeedTotal(total);
      setError(null);
      return;
    }

    if (!getToken()) {
      setError("フォローフィードを見るにはログインが必要です");
      setProducts([]);
      setFeedTotal(0);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await getFeedProducts({ limit: 30, following: true });
      setProducts(data.items);
      setFeedTotal(data.total);
      if (data.items.length === 0) {
        setError("フォロー中のユーザーの出品はまだありません");
      }
    } catch (err) {
      setProducts([]);
      setFeedTotal(0);
      setError(err instanceof Error ? err.message : "フォローフィードの読み込みに失敗しました");
    } finally {
      setLoading(false);
    }
  }, [initialProducts, total]);

  useEffect(() => {
    void loadMode(mode);
  }, [mode, loadMode]);

  return (
    <div className="relative h-full min-h-0">
      {loading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center pb-24">
          <p className="text-sm text-zinc-500">読み込み中…</p>
        </div>
      ) : error && products.length === 0 ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-zinc-50 px-6 pb-24 text-center">
          <div className="w-full max-w-xs rounded-2xl border border-zinc-200/80 bg-white px-6 py-8 shadow-sm">
            <p className="text-sm font-medium leading-relaxed text-zinc-800">{error}</p>
            {!getToken() && (
              <Link
                href="/account"
                className="mt-5 inline-flex items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/20 px-6 py-2.5 text-sm font-semibold text-[#8B6D21] transition hover:bg-[#C9A962]/30"
              >
                ログインへ
              </Link>
            )}
          </div>
        </div>
      ) : (
        <VideoFeed
          key={mode}
          initialProducts={products}
          total={feedTotal}
          feedMode={mode}
        />
      )}

      <div className="feed-mode-bar feed-mode-bar--overlay">
        <div
          className="feed-mode-tabs"
          role="tablist"
          aria-label="フィード切替"
          data-mode={mode}
        >
          {(
            [
              { id: "recommended" as const, label: "おすすめ" },
              { id: "following" as const, label: "フォロー中" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={`feed-mode-tab ${mode === tab.id ? "feed-mode-tab--active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
