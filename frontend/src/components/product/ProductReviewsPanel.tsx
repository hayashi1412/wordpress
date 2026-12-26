"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PostDetailSheet } from "@/components/post/PostDetailSheet";
import { StarRating } from "@/components/product/StarRating";
import { fetchProductReviews, reviewPostPath, type ProductReview } from "@/lib/reviews";
import { postThumbnail } from "@/lib/posts";
import type { CreatorPost } from "@/lib/posts";

interface ProductReviewsPanelProps {
  productId: number;
  onSummary?: (summary: { average_rating: number; review_count: number }) => void;
}

function formatReviewDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString("ja-JP", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

export function ProductReviewsPanel({ productId, onSummary }: ProductReviewsPanelProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    void fetchProductReviews(productId, { limit: 20 })
      .then((data) => {
        if (!alive) return;
        setReviews(data.items);
        setAverageRating(data.average_rating);
        setReviewCount(data.review_count);
        onSummary?.({
          average_rating: data.average_rating,
          review_count: data.review_count,
        });
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : "レビューを読み込めませんでした");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [productId]);

  const openReview = (review: ProductReview) => {
    setSelectedPost(review);
    setSheetOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white/95 px-4 py-4 shadow-sm">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wider text-zinc-500">総合評価</p>
          <div className="mt-1 flex items-center gap-2">
            <StarRating rating={averageRating || 0} />
            <span className="text-xs text-zinc-500">{reviewCount} 件</span>
          </div>
        </div>
        <Link
          href={reviewPostPath(productId)}
          className="flex min-h-[2.25rem] shrink-0 items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/15 px-4 py-2 text-xs font-semibold leading-snug text-[#8B6D21] transition hover:bg-[#C9A962]/25"
        >
          レビューを投稿
        </Link>
      </div>

      {loading && <p className="py-8 text-center text-sm text-zinc-500">読み込み中…</p>}

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {!loading && !error && reviews.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200/80 bg-white/95 px-4 py-10 text-center shadow-sm">
          <p className="text-sm text-zinc-600">まだレビューはありません</p>
          <Link
            href={reviewPostPath(productId)}
            className="mt-4 text-sm font-medium text-[#8B6D21] underline"
          >
            最初のレビューを投稿する
          </Link>
        </div>
      )}

      {!loading && !error && reviews.length > 0 && (
        <ul className="space-y-3">
          {reviews.map((review) => {
            const thumb = postThumbnail(review);
            return (
              <li key={review.id}>
                <button
                  type="button"
                  onClick={() => openReview(review)}
                  className="glass-panel flex w-full gap-3 rounded-2xl p-4 text-left transition hover:ring-1 hover:ring-[#C9A962]/30"
                >
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-xs text-zinc-400">
                      投稿
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-zinc-900">
                        {review.author_name || `ユーザー ${review.user_id}`}
                      </p>
                      <time className="shrink-0 text-[10px] text-zinc-400">
                        {formatReviewDate(review.created_at)}
                      </time>
                    </div>
                    {review.rating ? <StarRating rating={review.rating} size="sm" showValue={false} /> : null}
                    {review.theme ? (
                      <p className="mt-1 text-xs font-medium text-[#C9A962]">{review.theme}</p>
                    ) : null}
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-zinc-600">
                      {review.caption?.trim() || "キャプションなし"}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <PostDetailSheet
        post={selectedPost}
        isOpen={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setSelectedPost(null);
        }}
      />
    </div>
  );
}
