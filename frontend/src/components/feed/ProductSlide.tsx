"use client";

import { useEffect, useRef, useState } from "react";
import { usePurchase } from "@/contexts/PurchaseContext";
import { ActionRail } from "./ActionRail";
import { MediaPlayer } from "./MediaPlayer";
import type { FeedProduct } from "@/types/feed";

interface ProductSlideProps {
  product: FeedProduct;
}

export function ProductSlide({ product }: ProductSlideProps) {
  const { openPurchase } = usePurchase();
  const sectionRef = useRef<HTMLElement>(null);
  const [isActive, setIsActive] = useState(false);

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

  return (
    <section
      ref={sectionRef}
      className="relative h-full min-h-full w-full shrink-0 snap-start snap-always bg-zinc-950"
    >
      <button
        type="button"
        className="absolute inset-0 z-[1] h-full w-full cursor-pointer"
        aria-label={`${product.name}の詳細を見る`}
        onClick={() => openPurchase(product)}
      >
        <MediaPlayer src={product.video_url} isActive={isActive} alt={product.name} />
      </button>

      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-black/30 via-transparent to-black/70" />

      <ActionRail product={product} isActive={isActive} />

      <div className="absolute right-0 bottom-0 left-0 z-20 px-3 pb-24 pt-12">
        <div
          className={`rounded-2xl border border-white/20 bg-white/10 p-4 shadow-xl backdrop-blur-md transition-all duration-500 ${
            isActive ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
        >
          {product.category && (
            <p className="text-[10px] font-medium text-[#C9A962]">{product.category}</p>
          )}
          <h2 className="mt-0.5 line-clamp-2 text-base font-bold tracking-tight text-zinc-100">
            {product.name}
          </h2>
          <p className="mt-1.5 text-xl font-semibold text-[#C9A962]">
            ¥{product.price.toLocaleString()}
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPurchase(product);
            }}
            className="pointer-events-auto mt-3 w-full rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 py-3 text-sm font-bold tracking-wider text-[#E8D5A3] uppercase transition hover:bg-[#C9A962]/35 active:scale-95"
          >
            今すぐ購入
          </button>
        </div>
      </div>
    </section>
  );
}
