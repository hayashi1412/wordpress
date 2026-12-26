"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CategorySelect } from "@/components/sell/CategorySelect";
import { TagInput } from "@/components/sell/TagInput";
import { getToken } from "@/lib/auth";
import { LISTINGS_UPDATED_EVENT } from "@/lib/profile";
import { getProductCategories, resolveCategoryChain } from "@/lib/product-categories";
import { deleteMyListing, fetchMyListing, uploadListing } from "@/lib/sell";

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const VIDEO_ACCEPT = "video/mp4,video/webm,video/quicktime";
const ACCEPT = `${IMAGE_ACCEPT},${VIDEO_ACCEPT}`;
const MAX_MEDIA_FILES = 10;
const UNTITLED_DRAFT = "無題の下書き";

type MediaItem = {
  id: string;
  file: File;
  previewUrl: string | null;
};

type ListingMode = "publish" | "draft";

type ListingStatus = "draft" | "publish";

interface ProductListingFormProps {
  editId?: number;
  copyId?: number;
}

function createMediaItem(file: File): MediaItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  };
}

export function ProductListingForm({ editId, copyId }: ProductListingFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [shippingFee, setShippingFee] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState<number | "">("");
  const [childCategoryId, setChildCategoryId] = useState<number | "">("");
  const [tags, setTags] = useState<string[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [copySourceId, setCopySourceId] = useState<number | null>(copyId ?? null);
  const [editProductId, setEditProductId] = useState<number | null>(editId ?? null);
  const [listingStatus, setListingStatus] = useState<ListingStatus | null>(null);
  const [listingLoading, setListingLoading] = useState(Boolean(editId || copyId));
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingMode, setLoadingMode] = useState<ListingMode | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaItemsRef = useRef(mediaItems);
  const messageRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (message && messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [message]);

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

  useEffect(() => {
    if (!editId) return;

    let cancelled = false;
    setListingLoading(true);
    setMessage(null);

    (async () => {
      try {
        const token = getToken();
        if (!token) {
          setMessage({ type: "err", text: "編集するにはログインが必要です" });
          return;
        }

        const listing = await fetchMyListing(editId);
        if (cancelled) return;

        setEditProductId(listing.product_id);
        setListingStatus(listing.status === "draft" ? "draft" : "publish");
        setTitle(listing.title === UNTITLED_DRAFT ? "" : listing.title);
        setPrice(listing.price > 0 ? String(listing.price) : "");
        setShippingFee(listing.shipping_fee > 0 ? String(listing.shipping_fee) : "");
        setDescription(listing.description.trim() === "" ? "" : listing.description);
        setTags(listing.tags);
        setExistingImageUrls(listing.image_urls);

        if (listing.category_id) {
          const categories = await getProductCategories();
          if (cancelled) return;
          const chain = resolveCategoryChain(categories, listing.category_id);
          if (chain) {
            setParentCategoryId(chain.parentId);
            setChildCategoryId(chain.childId);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "err",
            text: err instanceof Error ? err.message : "商品の読み込みに失敗しました",
          });
        }
      } finally {
        if (!cancelled) setListingLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editId]);

  useEffect(() => {
    if (!copyId || editId) return;

    let cancelled = false;
    setListingLoading(true);
    setMessage(null);

    (async () => {
      try {
        const token = getToken();
        if (!token) {
          setMessage({ type: "err", text: "複製するにはログインが必要です" });
          return;
        }

        const listing = await fetchMyListing(copyId);
        if (cancelled) return;

        setCopySourceId(copyId);
        setEditProductId(null);
        setListingStatus(null);

        const baseTitle = listing.title === UNTITLED_DRAFT ? "" : listing.title;
        setTitle(baseTitle && !baseTitle.endsWith(" のコピー") ? `${baseTitle} のコピー` : baseTitle);
        setPrice(listing.price > 0 ? String(listing.price) : "");
        setShippingFee(listing.shipping_fee > 0 ? String(listing.shipping_fee) : "");
        setDescription(listing.description.trim() === "" ? "" : listing.description);
        setTags(listing.tags);
        setExistingImageUrls(listing.image_urls);

        if (listing.category_id) {
          const categories = await getProductCategories();
          if (cancelled) return;
          const chain = resolveCategoryChain(categories, listing.category_id);
          if (chain) {
            setParentCategoryId(chain.parentId);
            setChildCategoryId(chain.childId);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "err",
            text: err instanceof Error ? err.message : "商品の読み込みに失敗しました",
          });
        }
      } finally {
        if (!cancelled) setListingLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [copyId, editId]);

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

  const removeExistingImage = (url: string) => {
    setExistingImageUrls((prev) => prev.filter((item) => item !== url));
  };

  const clearMedia = () => {
    mediaItems.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setMediaItems([]);
    if (inputRef.current) inputRef.current.value = "";
  };

  const resetForm = () => {
    setTitle("");
    setPrice("");
    setShippingFee("");
    setDescription("");
    setParentCategoryId("");
    setChildCategoryId("");
    setTags([]);
    setExistingImageUrls([]);
    setCopySourceId(null);
    setEditProductId(null);
    setListingStatus(null);
    clearMedia();
  };

  const buildFormData = (mode: ListingMode): FormData | null => {
    const token = getToken();
    if (!token) {
      setMessage({ type: "err", text: "出品にはログインが必要です" });
      return null;
    }

    const priceNum = price.trim() ? parseInt(price, 10) : 0;
    const shippingFeeNum = shippingFee.trim() ? parseInt(shippingFee, 10) : 0;
    const titleTrim = title.trim();
    const descTrim = description.trim();
    const hasMedia = mediaItems.length > 0 || existingImageUrls.length > 0;

    if (mode === "publish") {
      const missing: string[] = [];
      if (!titleTrim) missing.push("商品名");
      if (!priceNum || priceNum <= 0) missing.push("価格（1円以上）");
      if (!descTrim) missing.push("商品説明");
      if (childCategoryId === "") missing.push("カテゴリー");
      if (missing.length > 0) {
        setMessage({
          type: "err",
          text: `未入力・未選択の項目があります: ${missing.join("、")}`,
        });
        return null;
      }
    } else {
      if (!titleTrim && !descTrim && !hasMedia && childCategoryId === "" && tags.length === 0) {
        setMessage({ type: "err", text: "下書き保存する内容を入力してください" });
        return null;
      }
    }

    const formData = new FormData();
    formData.append("title", titleTrim || UNTITLED_DRAFT);
    formData.append("price", String(mode === "publish" ? priceNum : Math.max(priceNum, 0)));
    formData.append("shipping_fee", String(Math.max(shippingFeeNum, 0)));
    formData.append("description", descTrim || " ");
    formData.append("status", mode);
    if (childCategoryId !== "") formData.append("category_id", String(childCategoryId));
    if (tags.length) formData.append("tags", tags.join(","));
    if (editProductId) formData.append("product_id", String(editProductId));
    if (
      copySourceId &&
      !editProductId &&
      mediaItems.length === 0 &&
      existingImageUrls.length > 0
    ) {
      formData.append("copy_from_product_id", String(copySourceId));
    }
    mediaItems.forEach((item) => formData.append("files", item.file));

    return formData;
  };

  const saveListing = async (mode: ListingMode) => {
    setMessage(null);
    const formData = buildFormData(mode);
    if (!formData) return;

    setLoading(true);
    setLoadingMode(mode);
    try {
      const body = await uploadListing(formData);
      const savedId = body.product_id;

      window.dispatchEvent(
        new CustomEvent(LISTINGS_UPDATED_EVENT, {
          detail: { productId: savedId },
        })
      );

      if (mode === "draft") {
        setEditProductId(savedId);
        setListingStatus("draft");
        setCopySourceId(null);
        setMessage({
          type: "ok",
          text: body.message || `下書きを保存しました（商品ID: ${savedId}）`,
        });
        return;
      }

      const isUpdate = Boolean(editProductId);
      setEditProductId(savedId);
      setListingStatus("publish");
      setMessage({
        type: "ok",
        text:
          body.message ||
          (isUpdate
            ? `「${body.title}」を更新しました（商品ID: ${savedId}）`
            : `「${body.title}」を出品しました（商品ID: ${savedId}）`),
      });
      if (!isUpdate) {
        resetForm();
      }
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "保存に失敗しました",
      });
    } finally {
      setLoading(false);
      setLoadingMode(null);
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    void saveListing("publish");
  };

  const handleDraftSave = () => {
    void saveListing("draft");
  };

  const handleDelete = async () => {
    if (!editProductId) return;

    const confirmMessage =
      listingStatus === "draft"
        ? "この下書きを削除しますか？"
        : "この出品を削除しますか？削除すると元に戻せません。";
    if (!window.confirm(confirmMessage)) return;

    setDeleting(true);
    setMessage(null);
    try {
      const result = await deleteMyListing(editProductId);
      window.dispatchEvent(
        new CustomEvent(LISTINGS_UPDATED_EVENT, {
          detail: { productId: editProductId, deleted: true },
        })
      );
      router.push("/account");
      setMessage({ type: "ok", text: result.message });
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "削除に失敗しました",
      });
    } finally {
      setDeleting(false);
    }
  };

  const totalMediaCount = mediaItems.length + existingImageUrls.length;
  const canAddMore = totalMediaCount < MAX_MEDIA_FILES;

  const isEditingPublished = listingStatus === "publish" && editProductId !== null;
  const publishLabel = isEditingPublished ? "変更を保存" : "出品する";
  const publishLoadingLabel = isEditingPublished ? "保存中…" : "出品中…";

  if (listingLoading) {
    return (
      <p className="py-12 text-center text-sm text-zinc-500">商品を読み込み中…</p>
    );
  }

  if (!hasToken) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-zinc-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="text-sm font-medium leading-relaxed text-zinc-800">
          商品を出品・下書き保存するにはログインが必要です。
        </p>
        <Link
          href="/account"
          className="inline-flex items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/20 px-6 py-2.5 text-sm font-semibold text-[#8B6D21] transition hover:bg-[#C9A962]/30"
        >
          ログイン・新規登録へ
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handlePublish} noValidate className="space-y-6">

      {copySourceId && !editProductId && (
        <p className="rounded-xl border border-[#C9A962]/25 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-400">
          複製モード · 元の商品 ID: {copySourceId} — 保存すると新しい出品として登録されます
        </p>
      )}

      {editProductId && (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-400">
          {listingStatus === "draft" ? "下書き" : "公開中"} · 商品 ID: {editProductId}
          {editId ? " を編集中" : ""}
        </p>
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
              : "border-zinc-200 bg-zinc-50 hover:border-[#C9A962]/40 hover:bg-zinc-100"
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

          {totalMediaCount === 0 ? (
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
              <p className="text-sm font-medium text-zinc-700">
                ドラッグ＆ドロップ、またはタップして選択
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                画像を複数選択できます（最大 {MAX_MEDIA_FILES} 件）
              </p>
            </>
          ) : (
            <p className="text-sm font-medium text-zinc-700">
              {canAddMore ? "タップして画像を追加" : `最大 ${MAX_MEDIA_FILES} 件まで選択済み`}
            </p>
          )}
        </div>

        {totalMediaCount > 0 && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {existingImageUrls.map((url, index) => (
                <div
                  key={url}
                  className="relative aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  {index === 0 && mediaItems.length === 0 && (
                    <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-[#A88632]">
                      メイン
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeExistingImage(url);
                    }}
                    className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-zinc-700 hover:bg-rose-900/80"
                    aria-label="保存済み画像を削除"
                  >
                    ×
                  </button>
                </div>
              ))}
              {mediaItems.map((item, index) => (
                <div
                  key={item.id}
                  className="relative aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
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
                  {index === 0 && existingImageUrls.length === 0 && item.previewUrl && (
                    <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-[#A88632]">
                      メイン
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMedia(item.id);
                    }}
                    className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-zinc-700 hover:bg-rose-900/80"
                    aria-label={`${item.file.name} を削除`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>{totalMediaCount} 件（1枚目がメイン画像）</span>
              <button
                type="button"
                onClick={() => {
                  clearMedia();
                  setExistingImageUrls([]);
                }}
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
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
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
          min={0}
          step={1}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          送料（円）
        </span>
        <input
          type="number"
          value={shippingFee}
          onChange={(e) => setShippingFee(e.target.value)}
          placeholder="0（送料無料）"
          min={0}
          step={1}
          className="glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
        <p className="mt-1.5 text-xs text-zinc-500">0円の場合は送料無料として表示されます</p>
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
          className="glass-panel w-full resize-none rounded-xl px-4 py-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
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
          ref={messageRef}
          role={message.type === "err" ? "alert" : "status"}
          className={`whitespace-pre-wrap break-words rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === "ok"
              ? "border-[#C9A962]/40 bg-[#f5f0e6] text-[#8B6D21]"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={handleDraftSave}
          disabled={loading || deleting || !hasToken}
          className="w-full rounded-full border border-zinc-200 bg-zinc-100 py-4 text-base font-semibold tracking-wide text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading && loadingMode === "draft" ? "下書き保存中…" : "下書き保存"}
        </button>
        <button
          type="submit"
          disabled={loading || deleting || !hasToken}
          className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-4 text-base font-bold tracking-wide text-[#A88632] transition hover:bg-[#C9A962]/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading && loadingMode === "publish" ? publishLoadingLabel : publishLabel}
        </button>
      </div>

      {editProductId && (
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={loading || deleting || !hasToken}
          className="w-full rounded-full border border-rose-500/30 bg-rose-950/25 py-3.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-950/45 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {deleting
            ? "削除中…"
            : listingStatus === "draft"
              ? "下書きを削除"
              : "出品を削除"}
        </button>
      )}
    </form>
  );
}
