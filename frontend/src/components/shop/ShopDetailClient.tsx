"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { PurchaseSheet } from "@/components/purchase/PurchaseSheet";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { PageShell } from "@/components/layout/PageShell";
import { getFeedProducts, getShop } from "@/lib/products";
import { fetchShopFollowStatus, FOLLOW_UPDATED_EVENT } from "@/lib/follows";
import type { FeedProduct, ShopItem } from "@/types/feed";

import { ShopProfileGrid } from "./ShopProfileGrid";
import { ShopProfileHeader } from "./ShopProfileHeader";
import { ShopSwipeBackDeck } from "./ShopSwipeBackDeck";

const PAGE_SIZE = 100;

interface ShopDetailClientProps {
  shopId: number;
}

export function ShopDetailClient({ shopId }: ShopDetailClientProps) {
  const [shop, setShop] = useState<ShopItem | null>(null);
  const [products, setProducts] = useState<FeedProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const loadingMoreRef = useRef(false);
  const skipRef = useRef(0);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    setProducts([]);
    setTotal(0);
    skipRef.current = 0;
    try {
      const [shopData, productData] = await Promise.all([
        getShop(shopId),
        getFeedProducts({
          shop_id: shopId,
          limit: PAGE_SIZE,
          skip: 0,
          sort: "recommended",
        }),
      ]);
      const logoFromProducts = productData.items
        .map((p) => p.shop_logo_url?.trim())
        .find(Boolean);
      setShop({
        ...shopData,
        image_url: shopData.image_url?.trim() || logoFromProducts || shopData.image_url,
      });
      setProducts(productData.items);
      setTotal(productData.total);
      skipRef.current = productData.items.length;
    } catch {
      setError("ショップ情報を読み込めませんでした");
      setShop(null);
      setProducts([]);
      setTotal(0);
      skipRef.current = 0;
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    const syncFollowers = () => {
      void fetchShopFollowStatus(shopId)
        .then((status) => setFollowerCount(status.follower_count))
        .catch(() => {
          /* ShopProfileGrid がエラー表示 */
        });
    };
    syncFollowers();
    window.addEventListener(FOLLOW_UPDATED_EVENT, syncFollowers);
    return () => window.removeEventListener(FOLLOW_UPDATED_EVENT, syncFollowers);
  }, [shopId]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || loading) return;

    const skip = skipRef.current;
    if (skip >= total) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const data = await getFeedProducts({
        shop_id: shopId,
        limit: PAGE_SIZE,
        skip,
        sort: "recommended",
      });
      setTotal(data.total);

      if (data.items.length === 0) {
        skipRef.current = data.total;
        return;
      }

      skipRef.current += data.items.length;

      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const next = data.items.filter((p) => !seen.has(p.id));
        return next.length > 0 ? [...prev, ...next] : prev;
      });
    } catch {
      setError("続きの商品を読み込めませんでした");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loading, shopId, total]);

  const hasMore = products.length < total;

  useEffect(() => {
    if (!hasMore || loading) return;
    const sentinel = sentinelRef.current;
    const scrollEl = sentinel?.closest(".app-scroll") as HTMLElement | null;
    if (!sentinel || !scrollEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { root: scrollEl, rootMargin: "400px 0px", threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, loading, products.length]);

  const title = shop?.name ?? `Shop #${shopId}`;

  return (
    <PurchaseProvider>
      <PageShell title={title} subtitle="ショップ" backHref="/" variant="tab" hideHeader>
        <ShopSwipeBackDeck>
        <div className="profile-page pb-2 pt-2">
          {loading && (
            <p className="py-12 text-center text-sm text-zinc-400">読み込み中…</p>
          )}
          {error && (
            <p className="glass-panel rounded-xl p-4 text-sm text-rose-300">{error}</p>
          )}
          {!loading && !error && shop && (
            <div className="shop-profile -mx-[var(--space-page-x)] overflow-x-clip">
              <div className="px-[var(--space-page-x)]">
                <ShopProfileHeader
                  shop={shop}
                  shopId={shopId}
                  followerCount={followerCount}
                  onFollowerCountChange={setFollowerCount}
                />
              </div>

              <section className="profile-feed">
                <div className="flex border-b border-white/10 bg-zinc-950/80">
                  <p className="relative flex-1 py-3 text-center text-xs font-semibold tracking-wide text-[#E8D5A3]">
                    投稿
                    <span className="absolute inset-x-6 bottom-0 h-px bg-[#C9A962]" aria-hidden />
                  </p>
                </div>

                <ShopProfileGrid products={products} loadingMore={loadingMore} />
                {hasMore && <div ref={sentinelRef} className="h-px w-full" aria-hidden />}
              </section>
            </div>
          )}
        </div>
        </ShopSwipeBackDeck>
      </PageShell>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
