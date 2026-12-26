"use client";

import { useCallback, useEffect, useState } from "react";
import { getToken } from "@/lib/auth";
import {
  fetchProductStats,
  formatCount,
  recordProductShare,
  toggleProductLike,
  type ProductInteractionStats,
} from "@/lib/product-interactions";

type Variant = "rail" | "inline" | "overlay";

interface UseProductInteractionOptions {
  productId: number;
  productName?: string;
  enabled?: boolean;
}

export function useProductInteraction({
  productId,
  productName,
  skipStatsFetch = false,
  enabled = true,
}: UseProductInteractionOptions & { skipStatsFetch?: boolean }) {
  const [stats, setStats] = useState<ProductInteractionStats>({
    product_id: productId,
    like_count: 0,
    share_count: 0,
    view_count: 0,
    liked_by_me: false,
  });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchProductStats(productId);
      setStats(data);
    } catch {
      /* ignore */
    }
  }, [productId]);

  useEffect(() => {
    if (skipStatsFetch || !enabled) return;
    void load();
  }, [load, skipStatsFetch, enabled]);

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 1500);
  };

  const handleLike = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (busy) return;
    if (!getToken()) {
      showToast("ログインが必要です");
      return;
    }
    setBusy(true);
    try {
      const result = await toggleProductLike(productId);
      setStats((prev) => ({
        ...prev,
        like_count: result.like_count,
        liked_by_me: result.liked_by_me,
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "いいねに失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const copyTextFallback = (text: string): boolean => {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleShare = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}/product/${productId}`;
    let shared = false;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: productName ?? "商品", url });
        showToast("シェアしました");
        shared = true;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
    }

    if (!shared) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(url);
          showToast("リンクをコピーしました");
          shared = true;
        }
      } catch {
        /* fallback below */
      }
    }

    if (!shared) {
      if (copyTextFallback(url)) {
        showToast("リンクをコピーしました");
        shared = true;
      } else {
        showToast("URLをコピーできませんでした");
      }
    }

    if (shared) {
      try {
        const shareCount = await recordProductShare(productId);
        setStats((prev) => ({ ...prev, share_count: shareCount }));
      } catch {
        /* ignore analytics failure */
      }
    }
  };

  return { stats, busy, toast, handleLike, handleShare, reload: load };
}

function IconHeart({
  filled,
  size = 22,
  clear = false,
}: {
  filled: boolean;
  size?: number;
  clear?: boolean;
}) {
  if (clear) {
    if (filled) {
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          className="text-rose-500"
          aria-hidden
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    }
    return (
      <span
        className="leading-none text-zinc-500"
        style={{ fontSize: `${Math.round(size * 1.05)}px` }}
        aria-hidden
      >
        ♡
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      className={filled ? "text-rose-400" : "currentColor"}
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function IconShare({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7" />
      <path d="M12 16V4M12 4l4 4M12 4L8 8" />
    </svg>
  );
}

const RAIL_BUTTON_CLASS =
  "pointer-events-auto flex h-11 w-11 flex-col items-center justify-center rounded-full border border-white/25 bg-black/35 text-white shadow-lg shadow-black/30 backdrop-blur-md transition hover:scale-105 hover:bg-black/50 active:scale-95";

interface ProductInteractionControlsProps {
  productId: number;
  productName?: string;
  variant?: Variant;
  showLabels?: boolean;
  showLikeCount?: boolean;
  showShareCount?: boolean;
  /** いいね数非表示のオーバーレイ等では API を叩かない */
  skipStatsFetch?: boolean;
  /** false のときは表示用の統計取得を行わない（画面外スライド向け） */
  enabled?: boolean;
}

export function ProductInteractionControls({
  productId,
  productName,
  variant = "inline",
  showLabels = true,
  showLikeCount = false,
  showShareCount = true,
  skipStatsFetch = false,
  enabled = true,
}: ProductInteractionControlsProps) {
  const { stats, toast, handleLike, handleShare } = useProductInteraction({
    productId,
    productName,
    skipStatsFetch,
    enabled,
  });

  if (variant === "rail") {
    return (
      <div className="flex flex-col items-center gap-3.5">
        <button
          type="button"
          onClick={(e) => void handleLike(e)}
          className={RAIL_BUTTON_CLASS}
          aria-label="いいね"
        >
          <IconHeart filled={stats.liked_by_me} size={18} />
        </button>
        <button
          type="button"
          onClick={(e) => void handleShare(e)}
          className={RAIL_BUTTON_CLASS}
          aria-label="シェア"
        >
          <IconShare size={17} />
          {showShareCount && (
            <span className="mt-0.5 text-[8px] font-semibold tabular-nums text-white/90">
              {formatCount(stats.share_count)}
            </span>
          )}
        </button>
        {toast && (
          <p
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-28 left-1/2 z-[150] -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-zinc-900/90 px-4 py-2 text-xs font-medium text-white shadow-xl"
          >
            {toast}
          </p>
        )}
      </div>
    );
  }

  if (variant === "overlay") {
    return (
      <button
        type="button"
        onClick={(e) => void handleLike(e)}
        className={`liquid-glass-chip flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${
          stats.liked_by_me ? "text-rose-500" : "text-zinc-500 hover:text-rose-400"
        }`}
        aria-label="いいね"
      >
        <IconHeart filled={stats.liked_by_me} size={17} clear />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={(e) => void handleLike(e)}
        className="flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-rose-300"
        aria-label="いいね"
      >
        <IconHeart filled={stats.liked_by_me} />
        {showLabels && <span>いいね</span>}
        {showLikeCount && (
          <span className="tabular-nums text-zinc-500">{formatCount(stats.like_count)}</span>
        )}
      </button>
      <button
        type="button"
        onClick={(e) => void handleShare(e)}
        className="flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-zinc-900"
        aria-label="シェア"
      >
        <IconShare />
        {showLabels && <span>シェア</span>}
        {showShareCount && (
          <span className="tabular-nums text-zinc-500">{formatCount(stats.share_count)}</span>
        )}
      </button>
      {toast && (
        <span
          role="status"
          aria-live="polite"
          className="rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-medium text-white"
        >
          {toast}
        </span>
      )}
    </div>
  );
}
