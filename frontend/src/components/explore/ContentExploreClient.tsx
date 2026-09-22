"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PostDetailSheet } from "@/components/post/PostDetailSheet";
import { PageShell } from "@/components/layout/PageShell";
import { MediaMasonry } from "@/components/shop/MediaMasonry";
import { ProductMasonry } from "@/components/shop/ProductMasonry";
import { fetchPostsByTag, postThumbnail, type CreatorPost } from "@/lib/posts";
import { getFeedProducts } from "@/lib/products";
import { formatTagLabel } from "@/lib/tags";
import type { FeedProduct } from "@/types/feed";

export type ExploreKind = "tag" | "category";
type ExploreTab = "products" | "posts";

interface ContentExploreClientProps {
  kind: ExploreKind;
  value: string;
  initialProducts?: FeedProduct[];
  initialPosts?: CreatorPost[];
  initialPrefetched?: boolean;
}

function parseExploreTab(value: string | null): ExploreTab {
  return value === "posts" ? "posts" : "products";
}

const KIND_META = {
  tag: {
    label: "Tag",
    subtitle: "タグ一覧",
    emptyProducts: "このタグの商品はありません",
    emptyPosts: "このタグの投稿はありません",
    formatTitle: formatTagLabel,
  },
  category: {
    label: "Category",
    subtitle: "カテゴリー一覧",
    emptyProducts: "このカテゴリーの商品はありません",
    emptyPosts: "このカテゴリーの投稿はありません",
    formatTitle: (value: string) => value.trim(),
  },
} as const;

export function ContentExploreClient({
  kind,
  value,
  initialProducts = [],
  initialPosts = [],
  initialPrefetched = false,
}: ContentExploreClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const meta = KIND_META[kind];
  const [tab, setTab] = useState<ExploreTab>(() => parseExploreTab(searchParams.get("tab")));
  const [products, setProducts] = useState<FeedProduct[]>(initialProducts);
  const [posts, setPosts] = useState<CreatorPost[]>(initialPosts);
  const [loading, setLoading] = useState(!initialPrefetched);
  const [error, setError] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [postSheetOpen, setPostSheetOpen] = useState(false);
  const ssrConsumedRef = useRef(initialPrefetched);

  const title = meta.formatTitle(value);
  const basePath = `/${kind}/${encodeURIComponent(value)}`;
  const backHref = "/categories";
  const returnTo = useMemo(() => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    return `${basePath}?${params}`;
  }, [basePath, tab]);

  const postMasonryItems = useMemo(
    () =>
      posts.map((post) => ({
        id: post.id,
        imageUrl: postThumbnail(post),
        label: post.caption?.slice(0, 40) || "投稿",
        badge:
          Boolean(post.video_url) && !post.image_urls.length ? "動画" : undefined,
      })),
    [posts]
  );

  useEffect(() => {
    setTab(parseExploreTab(searchParams.get("tab")));
  }, [searchParams]);

  const handleTabChange = (next: ExploreTab) => {
    setTab(next);
    const qs = next === "products" ? "" : `?tab=${next}`;
    router.replace(`${basePath}${qs}`, { scroll: false });
  };

  useEffect(() => {
    if (ssrConsumedRef.current) {
      return;
    }
    setLoading(true);
    setError(null);
    const productParams =
      kind === "tag"
        ? { tag: value, limit: 48, sort: "recommended" as const }
        : { category: value, limit: 48, sort: "recommended" as const };
    const postPromise =
      kind === "tag"
        ? fetchPostsByTag(value, { limit: 60 })
        : Promise.resolve({ items: [], total: 0 });

    Promise.all([getFeedProducts(productParams), postPromise])
      .then(([productList, postList]) => {
        setProducts(productList.items);
        setPosts(postList.items);
      })
      .catch(() => setError("読み込みに失敗しました"))
      .finally(() => setLoading(false));
  }, [kind, value]);

  const handleSelectPost = (postId: number) => {
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    setSelectedPost(post);
    setPostSheetOpen(true);
  };

  const handleClosePostSheet = () => {
    setPostSheetOpen(false);
    window.setTimeout(() => setSelectedPost(null), 320);
  };

  const emptyMessage = tab === "products" ? meta.emptyProducts : meta.emptyPosts;
  const isEmpty =
    tab === "products" ? products.length === 0 : posts.length === 0;

  return (
    <PageShell title={title || meta.label} subtitle={meta.subtitle} backHref={backHref} variant="tab">
      <section className="page-section">
        <p className="mb-1 text-xs font-semibold tracking-[0.2em] text-[#C9A962] uppercase">
          {meta.label}
        </p>
        <h1 className="text-xl font-bold text-zinc-900">{title}</h1>
      </section>

      <div className="profile-tabs" role="tablist" aria-label={`${meta.label}コンテンツ`}>
        {(
          [
            { id: "products" as const, label: "商品" },
            { id: "posts" as const, label: "投稿" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => handleTabChange(item.id)}
            className={`profile-tab ${tab === item.id ? "profile-tab--active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section
        aria-live="polite"
        className="shop-results-section page-section"
        role="tabpanel"
      >
        {loading && (
          <p className="py-10 text-center text-sm leading-relaxed text-zinc-400">
            読み込み中…
          </p>
        )}

        {error && (
          <p className="glass-panel rounded-xl p-5 text-sm leading-relaxed text-rose-300">
            {error}
          </p>
        )}

        {!loading && !error && isEmpty && (
          <p className="py-10 text-center text-sm leading-relaxed text-zinc-400">
            {emptyMessage}
          </p>
        )}

        {!loading && !error && !isEmpty && (
          <div className="search-result-container search-result-list">
            {tab === "products" ? (
              <ProductMasonry products={products} backHref={returnTo} />
            ) : (
              <MediaMasonry items={postMasonryItems} onItemClick={handleSelectPost} />
            )}
          </div>
        )}
      </section>

      <PostDetailSheet
        post={selectedPost}
        isOpen={postSheetOpen}
        onClose={handleClosePostSheet}
      />
    </PageShell>
  );
}
