"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { StarRatingInput } from "@/components/product/StarRating";
import { TagInput } from "@/components/sell/TagInput";
import { getToken } from "@/lib/auth";
import { createPost } from "@/lib/posts";
import { getProduct } from "@/lib/products";

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const VIDEO_ACCEPT = "video/mp4,video/webm,video/quicktime";
const ACCEPT = `${IMAGE_ACCEPT},${VIDEO_ACCEPT}`;
const MAX_MEDIA_FILES = 10;

type MediaItem = {
  id: string;
  file: File;
  previewUrl: string | null;
};

function createMediaItem(file: File): MediaItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  };
}

export function PostCreateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reviewProductId = Number(searchParams.get("product_id") ?? "");
  const isReviewMode =
    searchParams.get("review") === "1" &&
    Number.isFinite(reviewProductId) &&
    reviewProductId > 0;

  const [caption, setCaption] = useState("");
  const [theme, setTheme] = useState("");
  const [rating, setRating] = useState(0);
  const [reviewProductName, setReviewProductName] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaItemsRef = useRef(mediaItems);

  useEffect(() => {
    setHasToken(!!getToken());
  }, []);

  useEffect(() => {
    if (!isReviewMode) return;
    let alive = true;
    void getProduct(reviewProductId)
      .then((product) => {
        if (!alive) return;
        setReviewProductName(product.name);
      })
      .catch(() => {
        if (!alive) return;
        setReviewProductName(null);
      });
    return () => {
      alive = false;
    };
  }, [isReviewMode, reviewProductId]);

  useEffect(() => {
    mediaItemsRef.current = mediaItems;
  }, [mediaItems]);

  useEffect(() => {
    return () => {
      mediaItemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const addFiles = useCallback((files: FileList | File[]) => {
    const next = Array.from(files).filter(
      (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
    );
    if (!next.length) return;
    setMediaItems((prev) => {
      const room = MAX_MEDIA_FILES - prev.length;
      if (room <= 0) return prev;
      return [...prev, ...next.slice(0, room).map(createMediaItem)];
    });
  }, []);

  const removeMedia = (id: string) => {
    setMediaItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearMedia = () => {
    mediaItems.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setMediaItems([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasToken) {
      setMessage({ type: "err", text: "ログインが必要です" });
      return;
    }
    if (isReviewMode && rating < 1) {
      setMessage({ type: "err", text: "評価（1〜5つ星）を選択してください" });
      return;
    }
    if (!caption.trim() && mediaItems.length === 0) {
      setMessage({ type: "err", text: "写真・動画またはキャプションを入力してください" });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("caption", caption.trim());
      if (theme.trim()) formData.append("theme", theme.trim());
      if (tags.length) formData.append("tags", tags.join(","));
      if (isReviewMode) {
        formData.append("product_id", String(reviewProductId));
        formData.append("rating", String(rating));
      }
      mediaItems.forEach((item) => formData.append("files", item.file));
      await createPost(formData);
      setCaption("");
      setTheme("");
      setTags([]);
      setRating(0);
      clearMedia();
      setMessage({
        type: "ok",
        text: isReviewMode ? "レビューを投稿しました" : "投稿しました",
      });
      router.push(isReviewMode ? `/product/${reviewProductId}` : "/account?tab=content");
      router.refresh();
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "投稿に失敗しました",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      {!hasToken && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          投稿するには
          <Link href="/account" className="mx-1 font-semibold text-[#8B6D21] underline">
            ログイン
          </Link>
          が必要です
        </p>
      )}

      {isReviewMode && (
        <div className="glass-panel space-y-3 rounded-2xl px-4 py-4">
          <p className="text-xs font-medium tracking-wider text-[#C9A962]">商品レビュー</p>
          <p className="text-sm font-semibold text-zinc-900">
            {reviewProductName ?? `商品 #${reviewProductId}`}
          </p>
          <div>
            <p className="mb-2 text-xs font-medium tracking-wider text-zinc-400">評価</p>
            <StarRatingInput value={rating} onChange={setRating} />
          </div>
          <p className="text-xs leading-relaxed text-zinc-500">
            写真・キャプションは通常の投稿と同様に共有され、商品ページのレビューとして表示されます。
          </p>
        </div>
      )}

      <div
        className={`glass-panel relative rounded-2xl border-2 border-dashed p-6 transition ${
          dragOver ? "border-[#C9A962]/60 bg-[#C9A962]/5" : "border-zinc-200"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 py-4 text-center"
        >
          <span className="text-3xl text-[#C9A962]/80">＋</span>
          <span className="text-sm font-medium text-zinc-700">写真・動画を追加</span>
          <span className="text-xs text-zinc-500">最大 {MAX_MEDIA_FILES} 件</span>
        </button>

        {mediaItems.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {mediaItems.map((item) => (
                <div key={item.id} className="relative aspect-square overflow-hidden rounded-xl bg-zinc-50">
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-zinc-500">
                      動画
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(item.id)}
                    className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-zinc-700"
                    aria-label="削除"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={clearMedia}
              className="text-xs text-zinc-500 hover:text-rose-400"
            >
              すべてクリア
            </button>
          </div>
        )}
      </div>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          投稿テーマ
        </span>
        <input
          type="text"
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          placeholder="例：春のコーデ、新作ピアス紹介"
          maxLength={80}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          キャプション
        </span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="今日のコーデ、お気に入りのポイントなど"
          rows={5}
          maxLength={2000}
          className="glass-panel w-full resize-none rounded-xl px-4 py-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
      </label>

      <TagInput value={tags} onChange={setTags} />

      {message && (
        <p
          role={message.type === "err" ? "alert" : "status"}
          className={`whitespace-pre-wrap rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === "ok"
              ? "border-[#C9A962]/40 bg-[#f5f0e6] text-[#8B6D21]"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {message.text}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !hasToken}
        className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-4 text-base font-bold tracking-wide text-[#A88632] transition hover:bg-[#C9A962]/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "投稿中…" : isReviewMode ? "レビューを投稿する" : "投稿する"}
      </button>
    </form>
  );
}
