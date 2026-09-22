"use client";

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
        <div className="absolute inset-0 z-10 flex items-center justify-center px-6 pb-24 text-center">
          <div className="glass-panel rounded-2xl px-6 py-8">
            <p className="text-sm leading-relaxed text-zinc-300">{error}</p>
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
