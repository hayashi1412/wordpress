"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { getFeedProducts } from "@/lib/products";
import type { FeedMode } from "@/types/feed";
import { ProductSlide } from "./ProductSlide";
import type { FeedProduct } from "@/types/feed";

const PurchaseSheet = dynamic(
  () =>
    import("@/components/purchase/PurchaseSheet").then((mod) => ({
      default: mod.PurchaseSheet,
    })),
  { ssr: false }
);

const PAGE_SIZE = 30;
const RENDER_WINDOW = 2;

interface VideoFeedProps {
  initialProducts: FeedProduct[];
  total: number;
  feedMode?: FeedMode;
}

export function VideoFeed({
  initialProducts,
  total: initialTotal,
  feedMode = "recommended",
}: VideoFeedProps) {
  const [products, setProducts] = useState(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Map<number, HTMLElement>>(new Map());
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
        shuffle: feedMode === "recommended",
        following: feedMode === "following",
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
  }, [products.length, total, feedMode]);

  useEffect(() => {
    setProducts(initialProducts);
    setTotal(initialTotal);
    setActiveIndex(0);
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

  useEffect(() => {
    const root = scrollRef.current;
    if (!root || products.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIndex = activeIndex;
        let bestRatio = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idx = Number((entry.target as HTMLElement).dataset.slideIndex);
          if (!Number.isFinite(idx)) continue;
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestIndex = idx;
          }
        }
        if (bestRatio >= 0.5) {
          setActiveIndex((prev) => (prev === bestIndex ? prev : bestIndex));
        }
      },
      { root, threshold: [0.5, 0.75, 1] }
    );

    slideRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [products.length, activeIndex]);

  if (products.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="rounded-2xl border border-zinc-200/80 bg-white px-6 py-8 shadow-sm">
          <p className="text-sm font-medium tracking-wide text-zinc-800">
            コレクションは準備中です
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            しばらくしてから再度お試しください
          </p>
        </div>
      </div>
    );
  }

  return (
    <PurchaseProvider>
      <div className="flex h-full min-h-0 flex-col">
        <div
          ref={scrollRef}
          className="feed-scroll min-h-0 flex-1 snap-y snap-mandatory overflow-y-scroll overscroll-y-contain"
        >
          {products.map((product, index) => {
            const mounted = Math.abs(index - activeIndex) <= RENDER_WINDOW;
            return (
              <div
                key={product.id}
                ref={(el) => {
                  if (el) slideRefs.current.set(index, el);
                  else slideRefs.current.delete(index);
                }}
                data-slide-index={index}
                className="feed-slide relative h-full w-full shrink-0 snap-start snap-always"
              >
                <ProductSlide
                  product={product}
                  slideIndex={index}
                  activeIndex={activeIndex}
                  mounted={mounted}
                />
              </div>
            );
          })}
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
