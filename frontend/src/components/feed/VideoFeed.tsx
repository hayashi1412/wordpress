"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PurchaseSheet } from "@/components/purchase/PurchaseSheet";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { getFeedProducts } from "@/lib/products";
import { ProductSlide } from "./ProductSlide";
import type { FeedProduct } from "@/types/feed";

const PAGE_SIZE = 30;

interface VideoFeedProps {
  initialProducts: FeedProduct[];
  total: number;
}

export function VideoFeed({ initialProducts, total: initialTotal }: VideoFeedProps) {
  const [products, setProducts] = useState(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const hasMore = products.length < total;

  const loadMore = useCallback(async () => {
    if (loadingRef.current || products.length >= total) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const data = await getFeedProducts({
        skip: products.length,
        limit: PAGE_SIZE,
        shuffle: true,
      });
      setTotal(data.total);
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const next = data.items.filter((p) => !seen.has(p.id));
        return next.length > 0 ? [...prev, ...next] : prev;
      });
    } catch (err) {
      console.error("Failed to load more feed products", err);
      setError("続きの商品を読み込めませんでした");
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [products.length, total]);

  useEffect(() => {
    setProducts(initialProducts);
    setTotal(initialTotal);
  }, [initialProducts, initialTotal]);

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { root, threshold: 0, rootMargin: "240px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, products.length]);

  if (products.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="glass-panel rounded-2xl px-6 py-8">
          <p className="text-sm font-medium tracking-wide text-zinc-300">
            コレクションは準備中です
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            FastAPI（:3001）が起動しているかご確認ください
          </p>
        </div>
      </div>
    );
  }

  return (
    <PurchaseProvider>
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          className="feed-scroll min-h-0 flex-1 snap-y snap-mandatory overflow-y-scroll overscroll-y-contain"
        >
          {products.map((product) => (
            <ProductSlide key={product.id} product={product} />
          ))}
          <div
            ref={sentinelRef}
            className="feed-load-sentinel flex h-16 shrink-0 items-center justify-center"
            aria-hidden={!hasMore}
          >
            {loading && (
              <span className="text-xs text-zinc-500">読み込み中…</span>
            )}
            {error && !loading && (
              <button
                type="button"
                onClick={() => void loadMore()}
                className="text-xs text-[#C9A962] underline"
              >
                {error}（タップで再試行）
              </button>
            )}
          </div>
        </div>
      </div>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
