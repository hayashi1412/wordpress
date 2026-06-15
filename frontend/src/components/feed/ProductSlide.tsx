"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePurchase } from "@/contexts/PurchaseContext";
import { getShop } from "@/lib/products";
import { ActionRail } from "./ActionRail";
import { FeedSlideDeck } from "./FeedSlideDeck";
import type { FeedProduct } from "@/types/feed";

interface ProductSlideProps {
  product: FeedProduct;
}

const shopNameCache = new Map<number, string>();

export function ProductSlide({ product }: ProductSlideProps) {
  const router = useRouter();
  const { openPurchase } = usePurchase();
  const sectionRef = useRef<HTMLElement>(null);
  const [isActive, setIsActive] = useState(false);

  const shopId = product.shop_id ?? 1;
  const initialShopName =
    product.shop_name?.trim() ||
    shopNameCache.get(shopId) ||
    `Shop #${shopId}`;
  const [shopName, setShopName] = useState(initialShopName);

  useEffect(() => {
    setShopName(
      product.shop_name?.trim() || shopNameCache.get(shopId) || `Shop #${shopId}`
    );
  }, [product.shop_name, shopId]);

  useEffect(() => {
    if (product.shop_name?.trim()) {
      shopNameCache.set(shopId, product.shop_name.trim());
      return;
    }

    let alive = true;
    getShop(shopId)
      .then((shop) => {
        const resolved = shop.name?.trim();
        if (!resolved) return;
        shopNameCache.set(shopId, resolved);
        if (alive) setShopName(resolved);
      })
      .catch(() => {
        /* keep fallback label */
      });
    return () => {
      alive = false;
    };
  }, [product.shop_name, shopId]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setIsActive(entry.isIntersecting && entry.intersectionRatio >= 0.55),
      { threshold: [0, 0.25, 0.55, 0.85, 1] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const navigateToShop = useCallback(() => {
    router.push(`/shop/${shopId}`);
  }, [router, shopId]);

  return (
    <section
      ref={sectionRef}
      className="feed-slide relative h-full w-full shrink-0 snap-start snap-always bg-black"
    >
      <FeedSlideDeck
        product={product}
        isActive={isActive}
        shopId={shopId}
        shopName={shopName}
        onTap={() => openPurchase(product)}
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
          <p className="text-[10px] font-medium leading-relaxed tracking-wider text-[#C9A962]/90">
            {shopName}
          </p>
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
                openPurchase(product);
              }}
              className="pointer-events-auto rounded-full border border-white/30 bg-white/15 px-5 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/25 active:scale-95"
            >
              購入
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
