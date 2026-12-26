"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ProductImageCarousel } from "@/components/purchase/ProductImageCarousel";
import { ProductReviewsPanel } from "@/components/product/ProductReviewsPanel";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { StarRating } from "@/components/product/StarRating";
import { GiftCreatePanel } from "@/components/gift/GiftCreatePanel";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import { PageShell } from "@/components/layout/PageShell";
import { BackButton } from "@/components/layout/BackButton";
import { addToCart } from "@/lib/cart";
import { redirectToStripeCheckout } from "@/lib/checkout";
import { getToken } from "@/lib/auth";
import { categoryExplorePath } from "@/lib/categories";
import { tagExplorePath, formatTagLabel } from "@/lib/tags";
import { collectProductImages } from "@/lib/product-images";
import { fetchProductReviews } from "@/lib/reviews";
import { formatShippingFeeLabel } from "@/lib/shipping-fee";
import type { FeedProduct, PurchaseSelection } from "@/types/feed";

type DetailTab = "description" | "details" | "reviews";

const TAB_LABELS: Record<DetailTab, string> = {
  description: "説明",
  details: "詳細",
  reviews: "レビュー",
};

function safeBackHref(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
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
            className={`rounded-full px-4 py-2 text-sm transition-all duration-300 ${
              selected === opt
                ? "liquid-glass-accent border-0 text-white shadow-none"
                : "liquid-glass-chip text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ProductDetailClientProps {
  initialProduct: FeedProduct;
}

export function ProductDetailClient({ initialProduct }: ProductDetailClientProps) {
  const searchParams = useSearchParams();
  const backHref = safeBackHref(searchParams.get("back"));
  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState<"cart" | "buy" | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selection, setSelection] = useState<PurchaseSelection>({
    color: initialProduct.colors[0] ?? "Default",
    size: initialProduct.sizes[0] ?? "Free size",
  });
  const [activeTab, setActiveTab] = useState<DetailTab>("description");
  const [giftPanelOpen, setGiftPanelOpen] = useState(false);
  const [reviewSummary, setReviewSummary] = useState({ average_rating: 0, review_count: 0 });

  const handleReviewSummary = useCallback(
    (summary: { average_rating: number; review_count: number }) => {
      setReviewSummary(summary);
    },
    []
  );

  const images = collectProductImages(product);

  useEffect(() => {
    let alive = true;
    void fetchProductReviews(initialProduct.id, { limit: 1 })
      .then((data) => {
        if (!alive) return;
        setReviewSummary({
          average_rating: data.average_rating,
          review_count: data.review_count,
        });
      })
      .catch(() => {
        /* optional */
      });
    return () => {
      alive = false;
    };
  }, [initialProduct.id]);

  const handleAddToCart = async () => {
    setLoading("cart");
    setMessage(null);
    try {
      await addToCart(product, 1);
      setMessage({ type: "ok", text: "カートに追加しました" });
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

  const handleGift = () => {
    if (!getToken()) {
      setMessage({ type: "err", text: "ギフトを送るにはログインが必要です" });
      return;
    }
    setMessage(null);
    setGiftPanelOpen(true);
  };

  const actionFooter = (
    <div className="space-y-2">
      <button
        type="button"
        disabled={loading !== null || !product.in_stock}
        onClick={handleBuyNow}
        className="flex min-h-[2.75rem] w-full items-center justify-center rounded-full border border-[#C9A962]/55 bg-[#C9A962]/25 px-4 py-3 text-sm font-bold leading-snug text-[#8B6D21] transition hover:bg-[#C9A962]/35 active:scale-[0.98] disabled:opacity-50"
      >
        {loading === "buy" ? "Stripeへ移動中…" : "今すぐ購入"}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={loading !== null}
          onClick={handleGift}
          className="flex min-h-[2.5rem] items-center justify-center rounded-full border border-zinc-200 bg-white/95 px-3 py-2.5 text-xs font-semibold leading-snug text-zinc-900 shadow-sm transition hover:bg-zinc-50 active:scale-[0.98] disabled:opacity-50"
        >
          ギフト
        </button>
        <button
          type="button"
          disabled={loading !== null}
          onClick={handleAddToCart}
          className="flex min-h-[2.5rem] items-center justify-center rounded-full border border-zinc-200 bg-white/95 px-3 py-2.5 text-xs font-semibold leading-snug text-zinc-900 shadow-sm transition hover:bg-zinc-50 active:scale-[0.98] disabled:opacity-50"
        >
          {loading === "cart" ? "追加中…" : "カートに追加"}
        </button>
      </div>
    </div>
  );

  return (
    <PageShell
      title="Product"
      subtitle={product.name}
      backHref={backHref}
      variant="tab"
      hideHeader
      overlayBack={false}
      flush
      stickyFooter={actionFooter}
    >
      <div className="relative shrink-0 bg-black">
        <BackButton variant="overlay" fallbackHref={backHref} />
        <ProductImageCarousel images={images} alt={product.name} variant="fullscreen" />
      </div>

      <div className="product-detail-body">
        <div className="liquid-glass-float mt-4 px-4 py-4">
          {product.category && (
            <Link
              href={categoryExplorePath(product.category)}
              className="inline-block text-xs font-medium tracking-wider text-[#C9A962] transition hover:text-[#A88632]"
            >
              {product.category}
            </Link>
          )}
          <h1 className="mt-1 text-xl font-bold leading-snug text-zinc-900">{product.name}</h1>
          {reviewSummary.review_count > 0 ? (
            <div className="mt-1">
              <StarRating rating={reviewSummary.average_rating} />
            </div>
          ) : null}
          <p className="mt-2 text-2xl font-semibold text-[#C9A962]">
            ¥{product.price.toLocaleString()}
          </p>
          <p className="mt-1 text-sm text-zinc-400">{formatShippingFeeLabel(product.shipping_fee)}</p>
          {(product.tags ?? []).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(product.tags ?? []).map((tag) => (
                <Link
                  key={tag}
                  href={tagExplorePath(tag)}
                  className="liquid-glass-chip rounded-full px-3 py-1 text-xs text-[#A88632] transition hover:text-[#C9A962]"
                >
                  {formatTagLabel(tag)}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-2">
            <ProductInteractionControls
              productId={product.id}
              productName={product.name}
              variant="inline"
              showShareCount={false}
            />
          </div>
          {!product.in_stock && <p className="mt-1 text-sm text-rose-400">在庫切れ</p>}
          {product.shop_name && product.shop_id > 0 && (
            <Link
              href={`/shop/${product.shop_id}`}
              className="mt-3 inline-block text-sm text-zinc-400 transition hover:text-[#A88632]"
            >
              {product.shop_name} のショップを見る →
            </Link>
          )}
        </div>

        <div className="product-detail-tabs">
          {(Object.keys(TAB_LABELS) as DetailTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`product-detail-tab${
                activeTab === tab ? " product-detail-tab--active" : ""
              }`}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        <div className="py-5">
        {activeTab === "description" && (
          <article className="glass-panel purchase-description px-4 py-5">
            <div className="purchase-description text-[15px] leading-[1.85] tracking-wide text-zinc-900">
              {product.description?.trim() || "商品説明は準備中です。"}
            </div>
          </article>
        )}

        {activeTab === "details" && (
          <div className="space-y-5">
            {product.colors.length > 0 && (
              <OptionPills
                label="カラー"
                options={product.colors}
                selected={selection.color}
                onSelect={(color) => setSelection((prev) => ({ ...prev, color }))}
              />
            )}
            {product.sizes.length > 0 && (
              <OptionPills
                label="サイズ"
                options={product.sizes}
                selected={selection.size}
                onSelect={(size) => setSelection((prev) => ({ ...prev, size }))}
              />
            )}
            <dl className="divide-y divide-zinc-200/70 rounded-2xl border border-zinc-200/80 bg-white/90 px-4 py-1 text-sm shadow-sm">
              {product.category && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="shrink-0 text-xs text-zinc-500">カテゴリー</dt>
                  <dd className="text-right font-medium text-zinc-900">
                    <Link
                      href={categoryExplorePath(product.category)}
                      className="text-[#A88632] hover:underline"
                    >
                      {product.category}
                    </Link>
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="shrink-0 text-xs text-zinc-500">在庫状況</dt>
                <dd className="text-right font-medium text-zinc-900">
                  {product.in_stock ? "在庫あり" : "在庫切れ"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="shrink-0 text-xs text-zinc-500">送料</dt>
                <dd className="text-right font-medium text-zinc-900">
                  {formatShippingFeeLabel(product.shipping_fee)}
                </dd>
              </div>
              {(product.tags ?? []).length > 0 && (
                <div className="py-3">
                  <dt className="mb-2 text-xs text-zinc-500">タグ</dt>
                  <dd className="flex flex-wrap gap-2">
                    {(product.tags ?? []).map((tag) => (
                      <Link
                        key={tag}
                        href={tagExplorePath(tag)}
                        className="rounded-full border border-[#C9A962]/30 bg-[#f5f0e6] px-3 py-1 text-xs text-[#8B6D21] transition hover:border-[#C9A962]/60"
                      >
                        {formatTagLabel(tag)}
                      </Link>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {activeTab === "reviews" && (
          <ProductReviewsPanel
            productId={product.id}
            onSummary={handleReviewSummary}
          />
        )}

        {message && (
          <p
            className={`mt-5 whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-center text-sm ${
              message.type === "ok"
                ? "border border-[#C9A962]/30 bg-[#C9A962]/10 text-[#8B6D21]"
                : "border border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
        )}

        <RelatedProducts productId={product.id} />
        </div>
      </div>

      <GiftCreatePanel product={product} open={giftPanelOpen} onClose={() => setGiftPanelOpen(false)} />
    </PageShell>
  );
}
