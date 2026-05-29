"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePurchase } from "@/contexts/PurchaseContext";
import { addToCart } from "@/lib/cart";
import { redirectToStripeCheckout } from "@/lib/checkout";
import type { PurchaseSelection } from "@/types/feed";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5 text-[#C9A962]" aria-label={`rating ${rating}`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < Math.round(rating) ? "opacity-100" : "opacity-30"}>
          *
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

export function PurchaseSheet() {
  const { product, isOpen, closePurchase } = usePurchase();
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [loading, setLoading] = useState<"cart" | "buy" | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selection, setSelection] = useState<PurchaseSelection>({ color: "", size: "" });

  const rating = product ? 4 + (product.id % 6) / 10 : 5;

  useEffect(() => {
    if (!product) return;
    setSelection({
      color: product.colors[0] ?? "Default",
      size: product.sizes[0] ?? "Free size",
    });
    setMessage(null);
    setDragOffset(0);
  }, [product]);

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
      setMessage({ type: "ok", text: "\u30ab\u30fc\u30c8\u306b\u8ffd\u52a0\u3057\u307e\u3057\u305f" });
      setTimeout(handleClose, 900);
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "\u8ffd\u52a0\u306b\u5931\u6557\u3057\u307e\u3057\u305f",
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
        text: err instanceof Error ? err.message : "\u30ec\u30b8\u306b\u9032\u3081\u3089\u308c\u307e\u305b\u3093\u3067\u3057\u305f",
      });
      setLoading(null);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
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

  if (!product) return null;
  const imageSrc = product.image_url ?? product.video_url;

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
        className="purchase-sheet relative z-10 flex max-h-[94dvh] w-full max-w-[400px] flex-col overflow-hidden rounded-t-3xl border border-white/20 bg-zinc-950 shadow-2xl transition-transform duration-300 sm:max-h-[90vh] sm:min-h-[min(720px,90vh)] sm:max-w-[540px] sm:rounded-3xl"
        data-open={isOpen}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <div className="flex shrink-0 justify-center pt-3 sm:hidden">
          <div className="h-1 w-12 rounded-full bg-white/30" />
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 z-20 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-sm text-zinc-300"
          aria-label="Close"
        >
          x
        </button>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {imageSrc && (
            <div className="relative min-h-[320px] w-full shrink-0 bg-zinc-900 sm:min-h-[400px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc}
                alt={product.name}
                className="h-full w-full object-contain p-6"
              />
            </div>
          )}

          <div className="flex flex-1 flex-col p-5 pb-8 sm:p-7">
            {product.category && (
              <p className="text-xs font-medium tracking-wider text-[#C9A962]">
                {product.category}
              </p>
            )}
            <h2 className="mt-1 pr-8 text-xl font-bold leading-snug text-zinc-100 sm:text-2xl">
              {product.name}
            </h2>
            <Stars rating={rating} />
            <p className="mt-3 text-3xl font-semibold text-[#C9A962]">
              {"\u00a5"}
              {product.price.toLocaleString()}
              <span className="ml-2 text-sm font-normal text-zinc-500">{"\u7a0e\u8fbc"}</span>
            </p>
            {!product.in_stock && (
              <p className="mt-2 text-sm text-rose-400">{"\u5728\u5eab\u5207\u308c"}</p>
            )}
            {product.description && (
              <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                {product.description}
              </p>
            )}

            <div className="mt-6 space-y-4">
              <OptionPills
                label={"\u30ab\u30e9\u30fc"}
                options={product.colors}
                selected={selection.color}
                onSelect={(color) => setSelection((prev) => ({ ...prev, color }))}
              />
              <OptionPills
                label={"\u30b5\u30a4\u30ba"}
                options={product.sizes}
                selected={selection.size}
                onSelect={(size) => setSelection((prev) => ({ ...prev, size }))}
              />
            </div>

            {message && (
              <p
                className={`mt-4 whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-center text-sm ${
                  message.type === "ok"
                    ? "border border-[#C9A962]/30 bg-[#C9A962]/10 text-[#E8D5A3]"
                    : "border border-rose-500/30 bg-rose-950/40 text-rose-300"
                }`}
              >
                {message.text}
              </p>
            )}

            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={loading !== null || !product.in_stock}
                onClick={handleBuyNow}
                className="w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-4 text-base font-bold text-[#E8D5A3] transition hover:bg-[#C9A962]/40 active:scale-[0.98] disabled:opacity-50"
              >
                {loading === "buy" ? "Stripe\u3078\u79fb\u52d5\u4e2d\u2026" : "\u4eca\u3059\u3050\u8cfc\u5165\u30fb\u30ec\u30b8\u3078"}
              </button>
              <button
                type="button"
                disabled={loading !== null || !product.in_stock}
                onClick={handleAddToCart}
                className="glass-panel w-full rounded-full py-4 text-base font-semibold text-zinc-100 transition hover:bg-white/15 active:scale-[0.98] disabled:opacity-50"
              >
                {loading === "cart" ? "\u8ffd\u52a0\u4e2d\u2026" : "\u30ab\u30fc\u30c8\u306b\u8ffd\u52a0"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
