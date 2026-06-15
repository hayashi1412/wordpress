"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CategorySelect } from "@/components/sell/CategorySelect";
import { TagInput } from "@/components/sell/TagInput";
import { getToken } from "@/lib/auth";
import { LISTINGS_UPDATED_EVENT } from "@/lib/profile";

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const VIDEO_ACCEPT = "video/mp4,video/webm,video/quicktime";
const ACCEPT = `${IMAGE_ACCEPT},${VIDEO_ACCEPT}`;
const MAX_MEDIA_FILES = 10;

type MediaItem = {
  id: string;
  file: File;
  previewUrl: string | null;
};

/** FastAPI の detail（文字列 or バリデーション配列）を表示用テキストに変換 */
function formatApiError(body: unknown, status: number): string {
  if (!body || typeof body !== "object") {
    return `出品に失敗しました（HTTP ${status}）`;
  }
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: string }).msg);
        }
        return JSON.stringify(item);
      })
      .filter(Boolean);
    if (msgs.length) return msgs.join(" / ");
  }
  return `出品に失敗しました（HTTP ${status}）`;
}

function createMediaItem(file: File): MediaItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  };
}

export function ProductListingForm() {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState<number | "">("");
  const [childCategoryId, setChildCategoryId] = useState<number | "">("");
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
    mediaItemsRef.current = mediaItems;
  }, [mediaItems]);

  useEffect(() => {
    return () => {
      mediaItemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const list = Array.from(incoming).filter(
      (file) => file.type.startsWith("image/") || file.type.startsWith("video/")
    );
    if (!list.length) return;

    setMediaItems((prev) => {
      const remaining = MAX_MEDIA_FILES - prev.length;
      if (remaining <= 0) return prev;

      const existingKeys = new Set(
        prev.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`)
      );
      const next = [...prev];
      for (const file of list.slice(0, remaining)) {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        next.push(createMediaItem(file));
      }
      return next;
    });
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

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
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const token = getToken();
    if (!token) {
      setMessage({ type: "err", text: "出品にはログインが必要です" });
      return;
    }

    const priceNum = parseInt(price, 10);
    if (!title.trim() || !description.trim() || !priceNum || priceNum <= 0) {
      setMessage({ type: "err", text: "商品名・価格・説明を入力してください" });
      return;
    }
    if (childCategoryId === "") {
      setMessage({ type: "err", text: "カテゴリーを選択してください" });
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("price", String(priceNum));
    formData.append("description", description.trim());
    formData.append("category_id", String(childCategoryId));
    if (tags.length) formData.append("tags", tags.join(","));
    mediaItems.forEach((item) => formData.append("files", item.file));

    setLoading(true);
    try {
      const res = await fetch("/api/products/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const body: unknown = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(formatApiError(body, res.status));
      }
      setMessage({
        type: "ok",
        text: `「${(body as { title?: string }).title ?? title}」を出品しました（商品ID: ${(body as { product_id?: string }).product_id ?? "—"}）`,
      });
      window.dispatchEvent(
        new CustomEvent(LISTINGS_UPDATED_EVENT, {
          detail: { productId: (body as { product_id?: number }).product_id },
        })
      );
      setTitle("");
      setPrice("");
      setDescription("");
      setParentCategoryId("");
      setChildCategoryId("");
      setTags([]);
      clearMedia();
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "出品に失敗しました",
      });
    } finally {
      setLoading(false);
    }
  };

  const canAddMore = mediaItems.length < MAX_MEDIA_FILES;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!hasToken && (
        <div className="glass-panel rounded-2xl border-[#C9A962]/30 p-4 text-sm text-zinc-300">
          出品するには
          <Link href="/account" className="mx-1 text-[#E8D5A3] underline">
            ログイン
          </Link>
          してください。
        </div>
      )}

      <div>
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品画像 / 動画
        </span>
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && canAddMore && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (canAddMore) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => canAddMore && inputRef.current?.click()}
          className={`relative flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-all duration-300 ${
            dragOver
              ? "border-[#C9A962] bg-[#C9A962]/10"
              : "border-white/20 bg-zinc-900/50 hover:border-[#C9A962]/40 hover:bg-zinc-900/80"
          } ${!canAddMore ? "cursor-default opacity-60" : ""}`}
        >
          <input
            ref={inputRef}
            type="file"
            name="files"
            accept={ACCEPT}
            multiple
            className="hidden"
            disabled={!canAddMore}
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {mediaItems.length === 0 ? (
            <>
              <svg
                className="mb-3 text-[#C9A962]/80"
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M12 16V4M12 4L8 8M12 4l4 4" />
                <path d="M4 20h16" />
              </svg>
              <p className="text-sm font-medium text-zinc-200">
                ドラッグ＆ドロップ、またはタップして選択
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                画像を複数選択できます（最大 {MAX_MEDIA_FILES} 件）
              </p>
            </>
          ) : (
            <p className="text-sm font-medium text-zinc-200">
              {canAddMore ? "タップして画像を追加" : `最大 ${MAX_MEDIA_FILES} 件まで選択済み`}
            </p>
          )}
        </div>

        {mediaItems.length > 0 && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {mediaItems.map((item, index) => (
                <div
                  key={item.id}
                  className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-zinc-900"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center">
                      <span className="text-[10px] font-medium text-[#C9A962]">動画</span>
                      <span className="line-clamp-2 text-[10px] text-zinc-500">{item.file.name}</span>
                    </div>
                  )}
                  {index === 0 && item.previewUrl && (
                    <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-[#E8D5A3]">
                      メイン
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMedia(item.id);
                    }}
                    className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-zinc-200 hover:bg-rose-900/80"
                    aria-label={`${item.file.name} を削除`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>
                {mediaItems.length} 件選択中（1枚目がメイン画像）
              </span>
              <button
                type="button"
                onClick={clearMedia}
                className="text-zinc-500 hover:text-rose-400"
              >
                すべてクリア
              </button>
            </div>
          </div>
        )}
      </div>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品名
        </span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="例：淡水パール ピアス"
          maxLength={200}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          価格（円）
        </span>
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="3800"
          min={1}
          step={1}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          商品説明
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="商品特徴、素材、サイズ、お手入れ方法など"
          rows={5}
          className="glass-panel w-full resize-none rounded-xl px-4 py-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50"
          required
        />
      </label>

      <CategorySelect
        parentId={parentCategoryId}
        childId={childCategoryId}
        onParentChange={setParentCategoryId}
        onChildChange={setChildCategoryId}
      />

      <TagInput value={tags} onChange={setTags} />

      {message && (
        <p
          className={`whitespace-pre-wrap break-words rounded-xl px-4 py-3 text-sm ${
            message.type === "ok"
              ? "border border-[#C9A962]/30 bg-[#C9A962]/10 text-[#E8D5A3]"
              : "border border-rose-500/30 bg-rose-950/40 text-rose-300"
          }`}
        >
          {message.text}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !hasToken}
        className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-4 text-base font-bold tracking-wide text-[#E8D5A3] transition hover:bg-[#C9A962]/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "出品中…" : "出品する"}
      </button>
    </form>
  );
}
