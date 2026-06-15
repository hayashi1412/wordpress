"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePurchase } from "@/contexts/PurchaseContext";
import { ProductImageCarousel } from "@/components/purchase/ProductImageCarousel";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import { addToCart } from "@/lib/cart";
import { getProduct } from "@/lib/products";
import { redirectToStripeCheckout } from "@/lib/checkout";
import { createSocialGift } from "@/lib/gifts";
import { getToken } from "@/lib/auth";
import { collectProductImages } from "@/lib/product-images";
import type { FeedProduct, PurchaseSelection } from "@/types/feed";

type DetailTab = "description" | "details" | "reviews";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5 text-[#C9A962]" aria-label={`rating ${rating}`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < Math.round(rating) ? "opacity-100" : "opacity-30"}>
          ★
        </span>
      ))}
      <span className="ml-1 text-xs text-zinc-400">{rating.toFixed(1)}</span>
    </div>
  );
}

function OptionPills({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium tracking-wider text-zinc-400">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onSelect(opt)}
            className={`rounded-full border px-4 py-2 text-sm transition-all duration-300 ${
              selected === opt
                ? "border-[#C9A962]/60 bg-[#C9A962]/20 text-[#E8D5A3]"
                : "border-white/20 bg-white/5 text-zinc-300 hover:border-white/30 active:scale-95"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

const TAB_LABELS: Record<DetailTab, string> = {
  description: "説明",
  details: "詳細",
  reviews: "レビュー",
};

export function PurchaseSheet() {
  const { product, isOpen, closePurchase } = usePurchase();
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [loading, setLoading] = useState<"cart" | "buy" | "gift" | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selection, setSelection] = useState<PurchaseSelection>({ color: "", size: "" });
  const [activeTab, setActiveTab] = useState<DetailTab>("description");
  const [detailProduct, setDetailProduct] = useState<FeedProduct | null>(null);

  const rating = product ? 4 + (product.id % 6) / 10 : 5;
  const displayProduct = detailProduct ?? product;

  useEffect(() => {
    if (!product) return;
    setSelection({
      color: product.colors[0] ?? "Default",
      size: product.sizes[0] ?? "Free size",
    });
    setMessage(null);
    setDragOffset(0);
    setActiveTab("description");
    setDetailProduct(null);
  }, [product]);

  useEffect(() => {
    if (!product || !isOpen) return;
    let alive = true;
    void getProduct(product.id)
      .then((full) => {
        if (alive) setDetailProduct(full);
      })
      .catch(() => {
        if (alive) setDetailProduct(product);
      });
    return () => {
      alive = false;
    };
  }, [product, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const handleClose = useCallback(() => {
    closePurchase();
    setDragOffset(0);
  }, [closePurchase]);

  const handleAddToCart = async () => {
    if (!product) return;
    setLoading("cart");
    setMessage(null);
    try {
      await addToCart(product, 1);
      setMessage({ type: "ok", text: "カートに追加しました" });
      setTimeout(handleClose, 900);
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "追加に失敗しました",
      });
    } finally {
      setLoading(null);
    }
  };

  const handleBuyNow = async () => {
    if (!product) return;
    setLoading("buy");
    setMessage(null);
    try {
      await redirectToStripeCheckout(product.id, 1);
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "レジに進められませんでした",
      });
      setLoading(null);
    }
  };

  const handleGift = async () => {
    if (!product) return;
    if (!getToken()) {
      setMessage({ type: "err", text: "ギフトを送るにはログインが必要です" });
      return;
    }
    setLoading("gift");
    setMessage(null);
    try {
      const gift = await createSocialGift(product.id);
      const url = gift.claim_url;
      if (navigator.share) {
        await navigator.share({
          title: `${product.name} のギフト`,
          text: "住所を知らなくても贈れるギフトリンクです",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
      }
      setMessage({
        type: "ok",
        text: "ギフトリンクを作成しました。相手に共有してください。",
      });
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "ギフトリンクの作成に失敗しました",
      });
    } finally {
      setLoading(null);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input, .image-carousel")) return;
    dragStartY.current = e.clientY;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const delta = e.clientY - dragStartY.current;
    if (delta > 0) setDragOffset(delta);
  };
  const onPointerUp = () => {
    if (dragOffset > 120) handleClose();
    else setDragOffset(0);
    dragStartY.current = null;
  };

  if (!product || !displayProduct) return null;

  const images = collectProductImages(displayProduct);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-end justify-center transition-opacity duration-300 sm:items-center sm:p-6 ${
        isOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-label="Close"
        onClick={handleClose}
      />

      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        style={{
          transform: isOpen ? `translateY(${dragOffset}px)` : "translateY(100%)",
        }}
        className="purchase-sheet relative z-10 flex h-[min(92dvh,820px)] max-h-[min(92dvh,820px)] w-full max-w-[400px] flex-col overflow-hidden rounded-t-3xl border border-white/20 bg-zinc-950 shadow-2xl transition-transform duration-300 sm:max-w-[540px] sm:rounded-3xl"
        data-open={isOpen}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none flex-col items-center pt-3 active:cursor-grabbing sm:hidden"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label="下にスワイプして閉じる"
        >
          <div className="h-1 w-12 rounded-full bg-white/30" />
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 z-20 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-sm text-zinc-300"
          aria-label="Close"
        >
          ×
        </button>

        <div
          className="purchase-sheet-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-h-[36dvh] overflow-hidden sm:max-h-[40vh]">
            <ProductImageCarousel images={images} alt={displayProduct.name} />
          </div>

          <div className="px-5 pt-3 pb-2 sm:px-7 sm:pt-4">
            {displayProduct.category && (
              <p className="text-xs font-medium tracking-wider text-[#C9A962]">
                {displayProduct.category}
              </p>
            )}
            <h2 className="mt-1 pr-8 text-lg font-bold leading-snug text-zinc-100 sm:text-xl">
              {displayProduct.name}
            </h2>
            <Stars rating={rating} />
            <p className="mt-2 text-2xl font-semibold text-[#C9A962] sm:text-3xl">
              ¥{displayProduct.price.toLocaleString()}
              <span className="ml-2 text-sm font-normal text-zinc-500">税込</span>
            </p>
            <div className="mt-2">
              <ProductInteractionControls
                productId={displayProduct.id}
                productName={displayProduct.name}
                variant="inline"
                showShareCount={false}
              />
            </div>
            {!displayProduct.in_stock && (
              <p className="mt-1 text-sm text-rose-400">在庫切れ</p>
            )}
          </div>

          <div className="sticky top-0 z-10 flex gap-1 border-b border-white/10 bg-zinc-950/95 px-5 backdrop-blur-md sm:px-7">
            {(Object.keys(TAB_LABELS) as DetailTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex-1 border-b-2 px-2 py-3 text-xs font-semibold transition sm:text-sm ${
                  activeTab === tab
                    ? "border-[#C9A962] text-[#E8D5A3]"
                    : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>

          <div className="px-5 py-5 sm:px-7 sm:py-6">
            {activeTab === "description" && (
              <article className="purchase-description min-h-[32dvh] rounded-2xl border border-white/10 bg-zinc-900/60 px-4 py-5 sm:min-h-[280px] sm:px-5 sm:py-6">
                <div className="purchase-description text-[15px] leading-[1.85] tracking-wide text-zinc-100 sm:text-base sm:leading-8">
                  {displayProduct.description?.trim() || "商品説明は準備中です。"}
                </div>
              </article>
            )}

            {activeTab === "details" && (
              <div className="min-h-[32dvh] space-y-5 sm:min-h-[280px]">
                <OptionPills
                  label="カラー"
                  options={displayProduct.colors}
                  selected={selection.color}
                  onSelect={(color) => setSelection((prev) => ({ ...prev, color }))}
                />
                <OptionPills
                  label="サイズ"
                  options={displayProduct.sizes}
                  selected={selection.size}
                  onSelect={(size) => setSelection((prev) => ({ ...prev, size }))}
                />
              </div>
            )}

            {activeTab === "reviews" && (
              <div className="flex min-h-[32dvh] flex-col items-center justify-center rounded-xl border border-white/10 bg-white/5 px-4 py-10 text-center sm:min-h-[280px]">
                <p className="text-sm text-zinc-400">レビュー機能は準備中です。</p>
                <p className="mt-1 text-xs text-zinc-500">
                  近日中にユーザーレビューを公開予定です。
                </p>
              </div>
            )}

            {message && (
              <p
                className={`mt-5 whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-center text-sm ${
                  message.type === "ok"
                    ? "border border-[#C9A962]/30 bg-[#C9A962]/10 text-[#E8D5A3]"
                    : "border border-rose-500/30 bg-rose-950/40 text-rose-300"
                }`}
              >
                {message.text}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-white/10 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:space-y-3 sm:px-7 sm:pt-5 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={loading !== null || !displayProduct.in_stock}
              onClick={handleBuyNow}
              className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-3 text-base font-bold text-[#E8D5A3] transition hover:bg-[#C9A962]/40 active:scale-[0.98] disabled:opacity-50 sm:py-3.5"
            >
              {loading === "buy" ? "Stripeへ移動中…" : "今すぐ購入・レジへ"}
            </button>
            <button
              type="button"
              disabled={loading !== null}
              onClick={handleGift}
              className="glass-panel w-full rounded-full py-3 text-sm font-semibold text-zinc-100 transition hover:bg-white/15 active:scale-[0.98] disabled:opacity-50 sm:py-3.5 sm:text-base"
            >
              {loading === "gift" ? "リンク作成中…" : "🎁 ギフトリンクを作成"}
            </button>
            <button
              type="button"
              disabled={loading !== null}
              onClick={handleAddToCart}
              className="glass-panel w-full rounded-full py-3 text-sm font-semibold text-zinc-100 transition hover:bg-white/15 active:scale-[0.98] disabled:opacity-50 sm:py-3.5 sm:text-base"
            >
              {loading === "cart" ? "追加中…" : "カートに追加"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
