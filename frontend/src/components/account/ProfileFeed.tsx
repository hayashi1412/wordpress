"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePurchase } from "@/contexts/PurchaseContext";
import { usePollWhenVisible } from "@/hooks/usePollWhenVisible";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import {
  fetchProductStatsBatch,
  formatCount,
  type ProductInteractionStats,
} from "@/lib/product-interactions";
import { deleteMyPost, postThumbnail, isListablePost, type CreatorPost } from "@/lib/posts";
import { isListableProduct } from "@/lib/products";
import { PostDetailSheet } from "@/components/post/PostDetailSheet";
import type { FeedProduct } from "@/types/feed";

export type ProfileFeedTab = "posts" | "content" | "likes" | "saved";

interface FeedItem {
  id: number;
  imageUrl: string | null;
  title: string;
  href?: string;
}

interface ProfileFeedProps {
  tab: ProfileFeedTab;
  onTabChange: (tab: ProfileFeedTab) => void;
  savedItems: FeedItem[];
  likedProducts: FeedProduct[];
  listingProducts: FeedProduct[];
  contentPosts: CreatorPost[];
  listingsLoading?: boolean;
  listingsError?: string | null;
  contentLoading?: boolean;
  contentError?: string | null;
  onContentRefresh?: () => void;
}

function ListingStatsOverlay({ stats }: { stats: ProductInteractionStats | undefined }) {
  if (!stats) return null;
  return (
    <div className="absolute left-1 bottom-1 z-[1] flex gap-1.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] text-zinc-700">
      <span>👁 {formatCount(stats.view_count)}</span>
      <span>♥ {formatCount(stats.like_count)}</span>
    </div>
  );
}

function ProductGrid({
  products,
  onView,
  onEdit,
  onDuplicate,
  editable = false,
  statsMap,
}: {
  products: FeedProduct[];
  onView: (product: FeedProduct) => void;
  onEdit?: (product: FeedProduct) => void;
  onDuplicate?: (product: FeedProduct) => void;
  editable?: boolean;
  statsMap?: Map<number, ProductInteractionStats>;
}) {
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  useEffect(() => {
    if (openMenuId === null) return;
    const close = () => setOpenMenuId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenuId]);

  return (
    <ul className="profile-grid">
      {products.map((product) => {
        const image = product.image_url ?? product.image_urls?.[0] ?? null;
        const isDraft = product.status === "draft";
        return (
          <li key={product.id} className="profile-grid__cell">
            <button
              type="button"
              onClick={() => onView(product)}
              className="block h-full w-full"
              aria-label={`${product.name}の詳細を見る`}
            >
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt={product.name}
                  className={isDraft ? "opacity-85 saturate-[0.85]" : undefined}
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-zinc-100 p-2 text-center text-[10px] leading-snug text-zinc-500">
                  {product.name}
                </div>
              )}
            </button>
            {isDraft && editable ? (
              <button
                type="button"
                className="profile-draft-badge"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit?.(product);
                }}
              >
                下書き
              </button>
            ) : null}
            {!isDraft && editable && onEdit && onDuplicate ? (
              <div
                className="profile-grid__menu-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="profile-grid__menu-trigger"
                  aria-label="出品メニュー"
                  aria-expanded={openMenuId === product.id}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId((id) => (id === product.id ? null : product.id));
                  }}
                >
                  ⋮
                </button>
                {openMenuId === product.id ? (
                  <div className="profile-grid__menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-grid__menu-item"
                      onClick={() => {
                        setOpenMenuId(null);
                        onEdit(product);
                      }}
                    >
                      編集
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-grid__menu-item"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDuplicate(product);
                      }}
                    >
                      複製
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {editable && !isDraft ? (
              <ListingStatsOverlay stats={statsMap?.get(product.id)} />
            ) : null}
            {!editable && !isDraft && (
              <div className="absolute right-1 bottom-1 z-[1] scale-90">
                <ProductInteractionControls
                  productId={product.id}
                  productName={product.name}
                  variant="overlay"
                  skipStatsFetch
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PostGrid({
  posts,
  onSelect,
  onDelete,
}: {
  posts: CreatorPost[];
  onSelect: (post: CreatorPost) => void;
  onDelete?: (post: CreatorPost) => void;
}) {
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (openMenuId === null) return;
    const close = () => setOpenMenuId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenuId]);

  const handleDelete = async (post: CreatorPost) => {
    if (!onDelete || deletingId !== null) return;
    if (!window.confirm("この投稿を削除しますか？")) return;
    setDeletingId(post.id);
    try {
      await deleteMyPost(post.id);
      onDelete(post);
    } catch {
      /* エラーは親の再取得に任せる */
    } finally {
      setDeletingId(null);
      setOpenMenuId(null);
    }
  };

  return (
    <ul className="profile-grid">
      {posts.map((post) => {
        const image = postThumbnail(post);
        const isVideo = Boolean(post.video_url) && !post.image_urls.length;
        return (
          <li key={post.id} className="profile-grid__cell">
            <button
              type="button"
              onClick={() => onSelect(post)}
              className="block h-full w-full"
              aria-label={post.caption?.slice(0, 40) || "投稿を見る"}
            >
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={post.caption ?? "投稿"} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center bg-zinc-100 p-2 text-center text-[10px] leading-snug text-zinc-500">
                  {post.caption?.slice(0, 40) || "投稿"}
                </div>
              )}
              {isVideo && (
                <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-black/55 px-1 py-0.5 text-[9px] text-zinc-700">
                  動画
                </span>
              )}
            </button>
            {onDelete ? (
              <div
                className="profile-grid__menu-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="profile-grid__menu-trigger"
                  aria-label="投稿メニュー"
                  aria-expanded={openMenuId === post.id}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId((id) => (id === post.id ? null : post.id));
                  }}
                >
                  ⋮
                </button>
                {openMenuId === post.id ? (
                  <div className="profile-grid__menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-grid__menu-item"
                      disabled={deletingId === post.id}
                      onClick={() => void handleDelete(post)}
                    >
                      {deletingId === post.id ? "削除中…" : "削除"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileFeed({
  tab,
  onTabChange,
  savedItems,
  likedProducts,
  listingProducts,
  contentPosts,
  listingsLoading = false,
  listingsError = null,
  contentLoading = false,
  contentError = null,
  onContentRefresh,
}: ProfileFeedProps) {
  const router = useRouter();
  const { openPurchase } = usePurchase();
  const [statsMap, setStatsMap] = useState<Map<number, ProductInteractionStats>>(new Map());
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [postSheetOpen, setPostSheetOpen] = useState(false);

  const listableContentPosts = useMemo(
    () => contentPosts.filter(isListablePost),
    [contentPosts]
  );

  const publishedListingIds = useMemo(
    () => listingProducts.filter(isListableProduct).map((p) => p.id),
    [listingProducts]
  );

  const refreshListingStats = useCallback(async () => {
    if (tab !== "posts" || publishedListingIds.length === 0) return;
    try {
      const items = await fetchProductStatsBatch(publishedListingIds);
      setStatsMap(new Map(items.map((item) => [item.product_id, item])));
    } catch {
      /* ポーリング失敗は無視 */
    }
  }, [tab, publishedListingIds]);

  useEffect(() => {
    void refreshListingStats();
  }, [refreshListingStats]);

  usePollWhenVisible(refreshListingStats, 15000);

  const handleViewListing = (product: FeedProduct) => {
    openPurchase(product);
  };

  const handleEditListing = (product: FeedProduct) => {
    router.push(`/sell?edit=${product.id}`);
  };

  const handleDuplicateListing = (product: FeedProduct) => {
    router.push(`/sell?copy=${product.id}`);
  };

  const handleSelectPost = (post: CreatorPost) => {
    setSelectedPost(post);
    setPostSheetOpen(true);
  };

  const handleClosePostSheet = () => {
    setPostSheetOpen(false);
    window.setTimeout(() => setSelectedPost(null), 320);
  };

  return (
    <section className="profile-feed">
      <div className="profile-tabs" role="tablist" aria-label="マイページタブ">
        {(
          [
            { id: "posts" as const, label: "出品" },
            { id: "content" as const, label: "投稿" },
            { id: "likes" as const, label: "いいね" },
            { id: "saved" as const, label: "カート" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => onTabChange(t.id)}
            className={`profile-tab ${tab === t.id ? "profile-tab--active" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        listingsLoading ? (
          <p className="px-[var(--space-page-x)] py-12 text-center text-sm text-zinc-500">
            出品を読み込み中…
          </p>
        ) : listingsError ? (
          <div className="px-[var(--space-page-x)] py-12 text-center">
            <p className="text-sm text-rose-300">{listingsError}</p>
          </div>
        ) : listingProducts.length === 0 ? (
          <FeedEmpty tab="posts" />
        ) : (
          <ProductGrid
            products={listingProducts}
            onView={handleViewListing}
            onEdit={handleEditListing}
            onDuplicate={handleDuplicateListing}
            editable
            statsMap={statsMap}
          />
        )
      ) : tab === "content" ? (
        contentLoading ? (
          <p className="px-[var(--space-page-x)] py-12 text-center text-sm text-zinc-500">
            投稿を読み込み中…
          </p>
        ) : contentError ? (
          <div className="px-[var(--space-page-x)] py-12 text-center">
            <p className="text-sm text-rose-300">{contentError}</p>
          </div>
        ) : listableContentPosts.length === 0 ? (
          <FeedEmpty tab="content" />
        ) : (
          <PostGrid
            posts={listableContentPosts}
            onSelect={handleSelectPost}
            onDelete={() => onContentRefresh?.()}
          />
        )
      ) : tab === "likes" ? (
        likedProducts.length === 0 ? (
          <FeedEmpty tab="likes" />
        ) : (
          <ProductGrid
            products={likedProducts.filter(isListableProduct)}
            onView={openPurchase}
          />
        )
      ) : savedItems.length === 0 ? (
        <FeedEmpty tab="saved" />
      ) : (
        <ul className="profile-grid">
          {savedItems.map((item) => (
            <li key={item.id} className="profile-grid__cell">
              <Link href={item.href ?? "/cart"} className="block h-full w-full">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt={item.title} />
                ) : (
                  <div className="flex h-full items-center justify-center bg-zinc-100 p-2 text-center text-[10px] text-zinc-500">
                    {item.title}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <PostDetailSheet
        post={selectedPost}
        isOpen={postSheetOpen}
        onClose={handleClosePostSheet}
        onDeleted={() => onContentRefresh?.()}
      />
    </section>
  );
}

function FeedEmpty({ tab }: { tab: ProfileFeedTab }) {
  if (tab === "posts") {
    return (
      <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
        <Link
          href="/sell"
          className="liquid-glass-accent mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-light text-zinc-950 transition hover:brightness-110"
          aria-label="最初の出品"
        >
          ＋
        </Link>
        <p className="text-sm text-zinc-400">最初の商品を出品しよう</p>
      </div>
    );
  }

  if (tab === "content") {
    return (
      <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
        <Link
          href="/post/new"
          className="liquid-glass-accent mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-light text-zinc-950 transition hover:brightness-110"
          aria-label="最初の投稿"
        >
          ＋
        </Link>
        <p className="text-sm text-zinc-400">写真や動画を投稿してショップを彩ろう</p>
      </div>
    );
  }

  if (tab === "likes") {
    return (
      <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
        <p className="text-sm text-zinc-400">いいねした商品がここに並びます</p>
        <Link href="/" className="mt-3 text-sm font-medium text-[#C9A962] hover:underline">
          フィードを見る
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
      <p className="text-sm text-zinc-400">カートに追加した商品がここに並びます</p>
      <Link href="/categories" className="mt-3 text-sm font-medium text-[#C9A962] hover:underline">
        ショッピングへ
      </Link>
    </div>
  );
}
