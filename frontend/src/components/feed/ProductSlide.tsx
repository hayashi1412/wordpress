"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { recordProductView } from "@/lib/product-interactions";
import {
  fetchShopCached,
  getCachedShopName,
  primeShopFromProduct,
} from "@/lib/shop-cache";
import { ActionRail } from "./ActionRail";
import { FeedSlideDeck } from "./FeedSlideDeck";
import type { FeedProduct } from "@/types/feed";

interface ProductSlideProps {
  product: FeedProduct;
  slideIndex?: number;
  activeIndex?: number;
  mounted?: boolean;
}

export function ProductSlide({
  product,
  slideIndex,
  activeIndex,
  mounted = true,
}: ProductSlideProps) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const [isActiveInternal, setIsActiveInternal] = useState(false);

  const shopId = product.shop_id ?? 1;
  const controlled = slideIndex !== undefined && activeIndex !== undefined;
  const isActive = controlled ? slideIndex === activeIndex : isActiveInternal;

  primeShopFromProduct(shopId, product.shop_name, product.shop_logo_url);

  const initialShopName =
    product.shop_name?.trim() ||
    getCachedShopName(shopId) ||
    `Shop #${shopId}`;
  const [shopName, setShopName] = useState(initialShopName);

  useEffect(() => {
    setShopName(
      product.shop_name?.trim() || getCachedShopName(shopId) || `Shop #${shopId}`
    );
  }, [product.shop_name, shopId]);

  useEffect(() => {
    if (product.shop_name?.trim()) return;
    if (!isActive || !mounted) return;

    let alive = true;
    fetchShopCached(shopId)
      .then((shop) => {
        const resolved = shop.name?.trim();
        if (!resolved || !alive) return;
        setShopName(resolved);
      })
      .catch(() => {
        /* keep fallback label */
      });
    return () => {
      alive = false;
    };
  }, [product.shop_name, shopId, isActive, mounted]);

  useEffect(() => {
    if (controlled) return;
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setIsActiveInternal(entry.isIntersecting && entry.intersectionRatio >= 0.55),
      { threshold: [0, 0.25, 0.55, 0.85, 1] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [controlled]);

  useEffect(() => {
    if (!isActive || !mounted) return;
    void recordProductView(product.id).catch(() => {
      /* 閲覧記録失敗は UI に影響させない */
    });
  }, [isActive, mounted, product.id]);

  const navigateToShop = useCallback(() => {
    router.push(`/shop/${shopId}`);
  }, [router, shopId]);

  const openProductDetail = useCallback(() => {
    router.push(`/product/${product.id}?back=${encodeURIComponent("/")}`);
  }, [router, product.id]);

  if (!mounted) {
    return (
      <section
        ref={sectionRef}
        className="relative h-full w-full bg-black"
        aria-hidden
      />
    );
  }

  return (
    <section
      ref={sectionRef}
      className="relative h-full w-full bg-black"
    >
      <FeedSlideDeck
        product={product}
        isActive={isActive}
        shopId={shopId}
        shopName={shopName}
        onTap={openProductDetail}
        onGoShop={navigateToShop}
      />

      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-black/40 via-transparent to-black/80" />

      <ActionRail product={product} isActive={isActive} />

      <div className="feed-info-overlay pointer-events-none absolute right-0 bottom-0 left-0 z-20 px-5 pb-1">
        <div
          className={`transition-all duration-500 ${
            isActive ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
        >
          <Link
            href={`/shop/${shopId}`}
            prefetch={false}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto inline-block max-w-full truncate text-[10px] font-medium leading-relaxed tracking-wider text-[#C9A962]/90 transition hover:text-[#E8D5A3] active:opacity-80"
          >
            {shopName}
          </Link>
          <h2 className="mt-2 line-clamp-2 text-sm font-medium leading-relaxed text-white/90 drop-shadow-md">
            {product.name}
          </h2>
          <div className="mt-3 flex items-center justify-between gap-4">
            <p className="text-lg font-semibold leading-relaxed text-[#E8D5A3] drop-shadow-md">
              ¥{product.price.toLocaleString()}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openProductDetail();
              }}
              className="feed-glass-pill pointer-events-auto px-5 py-2.5 text-xs font-bold"
            >
              購入
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
