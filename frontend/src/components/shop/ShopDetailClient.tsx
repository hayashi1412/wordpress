"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { PageShell } from "@/components/layout/PageShell";
import { getFeedProducts, getShop } from "@/lib/products";
import { fetchShopFollowStatus, FOLLOW_UPDATED_EVENT } from "@/lib/follows";
import { formatShopHandle } from "@/lib/eve";
import type { FeedProduct, ShopItem } from "@/types/feed";

import { ShopProfileFeed, type ShopFeedTab } from "./ShopProfileGrid";
import { ShopProfileHeader } from "./ShopProfileHeader";
import { ShopSwipeBackDeck } from "./ShopSwipeBackDeck";

const PAGE_SIZE = 100;

interface ShopDetailClientProps {
  shopId: number;
  userNicename?: string;
  initialShop?: ShopItem | null;
  initialProducts?: FeedProduct[];
  initialTotal?: number;
}

export function ShopDetailClient({
  shopId,
  userNicename,
  initialShop = null,
  initialProducts = [],
  initialTotal = 0,
}: ShopDetailClientProps) {
  const [shop, setShop] = useState<ShopItem | null>(initialShop);
  const [products, setProducts] = useState<FeedProduct[]>(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(!initialShop);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [feedTab, setFeedTab] = useState<ShopFeedTab>("posts");
  const loadingMoreRef = useRef(false);
  const skipRef = useRef(initialProducts.length);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const ssrConsumedRef = useRef(Boolean(initialShop));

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
      if (!ssrConsumedRef.current) {
        setShop(null);
        setProducts([]);
        setTotal(0);
        skipRef.current = 0;
      }
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    if (ssrConsumedRef.current) {
      return;
    }
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    const syncFollowers = () => {
      void fetchShopFollowStatus(shopId)
        .then((status) => setFollowerCount(status.follower_count))
        .catch(() => {
          /* ShopProfileActions がエラー表示 */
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
    if (!hasMore || loading || feedTab !== "posts") return;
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
  }, [feedTab, hasMore, loadMore, loading, products.length]);

  const title = shop?.name ?? `Shop #${shopId}`;

  return (
    <PageShell title={title} subtitle="ショップ" backHref="/" variant="tab" hideHeader flush>
      <ShopSwipeBackDeck>
          <div className="profile-page pt-[var(--space-page-y)]">
            {loading && (
              <p className="px-[var(--space-page-x)] py-12 text-center text-sm text-zinc-500">
                読み込み中…
              </p>
            )}
            {error && (
              <div className="px-[var(--space-page-x)]">
                <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
              </div>
            )}
            {!loading && !error && shop && (
              <>
                <div className="px-[var(--space-page-x)]">
                  <ShopProfileHeader
                    shop={{ ...shop, product_count: total || products.length }}
                    shopId={shopId}
                    shopHandle={userNicename ? formatShopHandle(userNicename) : undefined}
                    followerCount={followerCount}
                    onFollowerCountChange={setFollowerCount}
                  />
                </div>

                <ShopProfileFeed
                  tab={feedTab}
                  onTabChange={setFeedTab}
                  products={products}
                  shopId={shopId}
                  loadingMore={loadingMore}
                />
                {hasMore && feedTab === "posts" && (
                  <div ref={sentinelRef} className="h-px w-full" aria-hidden />
                )}
              </>
            )}
          </div>
      </ShopSwipeBackDeck>
    </PageShell>
  );
}
