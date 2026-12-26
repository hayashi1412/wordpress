"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const emptySubscribe = () => () => {};
import Link from "next/link";
import { ProductImageCarousel } from "@/components/purchase/ProductImageCarousel";
import { getToken } from "@/lib/auth";
import { formatCount } from "@/lib/product-interactions";
import { tagExplorePath } from "@/lib/tags";
import { StarRating } from "@/components/product/StarRating";
import {
  createPostComment,
  deleteMyPost,
  fetchPostComments,
  fetchPostDetail,
  togglePostLike,
  type CreatorPost,
  type CreatorPostComment,
  type CreatorPostDetail,
} from "@/lib/posts";

interface PostDetailSheetProps {
  post: CreatorPost | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

function formatPostDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ja-JP", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function collectPostImages(post: CreatorPost): string[] {
  const urls: string[] = [];
  for (const url of post.image_urls) {
    if (url && !urls.includes(url)) urls.push(url);
  }
  if (!urls.length && post.thumbnail_url) urls.push(post.thumbnail_url);
  return urls;
}

export function PostDetailSheet({
  post,
  isOpen,
  onClose,
  onDeleted,
}: PostDetailSheetProps) {
  const [detail, setDetail] = useState<CreatorPostDetail | null>(null);
  const [comments, setComments] = useState<CreatorPostComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [liking, setLiking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!post) return;
    setLoading(true);
    setError(null);
    try {
      const [postDetail, commentList] = await Promise.all([
        fetchPostDetail(post.id),
        fetchPostComments(post.id),
      ]);
      setDetail(postDetail);
      setComments(commentList.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "投稿を読み込めませんでした");
      setDetail(null);
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [post]);

  useEffect(() => {
    if (!isOpen || !post) {
      setDetail(null);
      setComments([]);
      setCommentText("");
      setConfirmingDelete(false);
      setError(null);
      return;
    }
    setConfirmingDelete(false);
    void loadDetail();
  }, [isOpen, post, loadDetail]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const handleLike = async () => {
    if (!detail || liking) return;
    if (!getToken()) {
      setError("いいねするにはログインが必要です");
      return;
    }
    setLiking(true);
    try {
      const result = await togglePostLike(detail.id);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              like_count: result.like_count,
              liked_by_me: result.liked_by_me,
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "いいねに失敗しました");
    } finally {
      setLiking(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || submittingComment) return;
    const body = commentText.trim();
    if (!body) return;
    if (!getToken()) {
      setError("コメントするにはログインが必要です");
      return;
    }
    setSubmittingComment(true);
    setError(null);
    try {
      const comment = await createPostComment(detail.id, body);
      setComments((prev) => [...prev, comment]);
      setDetail((prev) =>
        prev ? { ...prev, comment_count: prev.comment_count + 1 } : prev
      );
      setCommentText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "コメントの投稿に失敗しました");
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    const targetId = detail?.id ?? post?.id;
    if (!targetId || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMyPost(targetId);
      setConfirmingDelete(false);
      onDeleted?.();
      onClose();
    } catch (err) {
      setConfirmingDelete(false);
      setError(err instanceof Error ? err.message : "削除に失敗しました");
    } finally {
      setDeleting(false);
    }
  };

  if (!post || !isOpen || !mounted) return null;

  const display = detail ?? post;
  const imageUrls = collectPostImages(display);
  const hasVideo = Boolean(display.video_url);
  const hasImages = imageUrls.length > 0;

  return createPortal(
    <div
      className="post-detail-overlay fixed inset-0 z-[200] mx-auto flex min-h-0 max-w-[450px] flex-col bg-[var(--background)] shadow-2xl"
      role="dialog"
      aria-modal="true"
      aria-label="投稿詳細"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {(hasVideo || hasImages) && (
          <div className="relative shrink-0 bg-black">
            <button
              type="button"
              onClick={onClose}
              className="liquid-glass-chip absolute top-4 left-4 z-20 flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-500 transition hover:text-zinc-900"
              aria-label="戻る"
            >
              ←
            </button>
            {hasVideo ? (
              <div className="product-detail-hero">
                <video
                  src={display.video_url!}
                  controls
                  playsInline
                  className="product-detail-hero__img"
                  poster={display.thumbnail_url ?? undefined}
                />
              </div>
            ) : (
              <ProductImageCarousel
                images={imageUrls}
                alt={display.caption ?? "投稿"}
                variant="fullscreen"
              />
            )}
          </div>
        )}

        {!hasVideo && !hasImages && (
          <div className="relative px-[var(--space-page-x)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="liquid-glass-chip flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-500 transition hover:text-zinc-900"
              aria-label="戻る"
            >
              ←
            </button>
          </div>
        )}

        <div className="post-detail-body">
          <div className="liquid-glass-float mt-4 px-4 py-4">
            <p className="text-xs text-zinc-500">{formatPostDate(display.created_at)}</p>

            {display.theme ? (
              <p className="mt-2 text-sm font-semibold tracking-wide text-[#C9A962]">
                {display.theme}
              </p>
            ) : null}

            {display.product_id && display.rating ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <StarRating rating={display.rating} size="sm" />
                <Link
                  href={`/product/${display.product_id}`}
                  className="text-xs font-medium text-[#A88632] underline"
                >
                  レビュー対象の商品を見る
                </Link>
              </div>
            ) : null}

            {display.caption ? (
              <p className="purchase-description mt-3 text-[15px] leading-relaxed text-zinc-900">
                {display.caption}
              </p>
            ) : (
              <p className="mt-3 text-sm text-zinc-400">キャプションなし</p>
            )}

            {display.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {display.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={tagExplorePath(tag)}
                    className="liquid-glass-chip rounded-full px-3 py-1 text-xs text-[#A88632] transition hover:text-[#C9A962]"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center gap-4">
              <button
                type="button"
                onClick={() => void handleLike()}
                disabled={liking || loading}
                className={`flex items-center gap-1.5 text-sm transition ${
                  detail?.liked_by_me ? "text-rose-500" : "text-zinc-600 hover:text-rose-500"
                }`}
                aria-pressed={detail?.liked_by_me ?? false}
              >
                <span className="text-lg leading-none">{detail?.liked_by_me ? "♥" : "♡"}</span>
                <span>{formatCount(detail?.like_count ?? 0)}</span>
              </button>
              <p className="text-sm text-zinc-500">
                コメント {formatCount(detail?.comment_count ?? comments.length)}
              </p>
            </div>
          </div>

          <div className="mt-5 px-1">
            <h3 className="mb-3 text-xs font-semibold tracking-[0.15em] text-[#C9A962] uppercase">
              コメント
            </h3>

            {loading ? (
              <p className="py-4 text-center text-sm text-zinc-400">読み込み中…</p>
            ) : comments.length === 0 ? (
              <p className="py-2 text-sm text-zinc-400">まだコメントはありません</p>
            ) : (
              <ul className="space-y-3">
                {comments.map((comment) => (
                  <li key={comment.id} className="glass-panel rounded-xl px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-medium text-zinc-700">
                        {comment.author_name || `ユーザー ${comment.user_id}`}
                      </p>
                      <time className="shrink-0 text-[10px] text-zinc-400">
                        {formatPostDate(comment.created_at)}
                      </time>
                    </div>
                    <p className="purchase-description mt-1 text-sm leading-relaxed text-zinc-800">
                      {comment.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={(e) => void handleCommentSubmit(e)} className="mt-4 space-y-2">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="コメントを入力…"
                rows={3}
                maxLength={1000}
                className="glass-panel w-full resize-none rounded-xl px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-2.5 text-sm font-semibold text-[#A88632] transition hover:bg-[#C9A962]/35 disabled:opacity-50"
              >
                {submittingComment ? "送信中…" : "コメントする"}
              </button>
            </form>
          </div>

          {onDeleted && (
            <div className="mt-6 px-1">
              {confirmingDelete ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center">
                  <p className="text-xs font-medium text-rose-800">
                    この投稿を削除しますか？元に戻せません。
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmingDelete(false)}
                      className="flex-1 rounded-full border border-zinc-200 bg-white py-2 text-xs font-semibold text-zinc-700"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      className="flex-1 rounded-full bg-rose-600 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {deleting ? "削除中…" : "削除する"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={deleting}
                  className="w-full rounded-full border border-rose-200 bg-rose-50 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                >
                  投稿を削除
                </button>
              )}
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
