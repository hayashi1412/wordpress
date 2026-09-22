"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

interface ProductImageCarouselProps {
  images: string[];
  alt: string;
  /** sheet=購入シート / page=詳細の大きめ / fullscreen=画面いっぱい */
  variant?: "sheet" | "page" | "fullscreen";
}

const VARIANT_STYLES = {
  sheet: {
    stage: "h-[min(28dvh,300px)]",
    image: "object-contain p-4",
    overlayDots: false,
  },
  page: {
    stage: "h-[min(56dvh,560px)]",
    image: "object-contain p-1 sm:p-2",
    overlayDots: false,
  },
  fullscreen: {
    stage: "product-detail-hero",
    image: "product-detail-hero__img",
    overlayDots: true,
  },
} as const;

export function ProductImageCarousel({
  images,
  alt,
  variant = "sheet",
}: ProductImageCarouselProps) {
  const styles = VARIANT_STYLES[variant];
  const [activeIndex, setActiveIndex] = useState(0);
  const carouselId = useId();
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveIndex(0);
  }, [images]);

  const goTo = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  if (images.length === 0) return null;

  if (images.length === 1) {
    return (
      <div className={`relative shrink-0 bg-black ${styles.stage}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[0]}
          alt={alt}
          className={`h-full w-full ${styles.image}`}
        />
      </div>
    );
  }

  const dots = (
    <>
      <div
        className={`flex items-center justify-center gap-1.5 ${
          styles.overlayDots
            ? "absolute inset-x-0 bottom-4 z-10"
            : "pb-3 pt-1"
        }`}
      >
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => {
              const carousel = carouselRef.current;
              if (carousel) {
                carousel.scrollTo({
                  left: index * carousel.clientWidth,
                  behavior: "smooth",
                });
              }
              goTo(index);
            }}
            className={`h-1.5 rounded-full transition-all ${
              index === activeIndex ? "w-5 bg-[#C9A962]" : "w-1.5 bg-white/40"
            }`}
            aria-label={`画像 ${index + 1}`}
          />
        ))}
      </div>
      {!styles.overlayDots && (
        <p className="pb-2 text-center text-[10px] tracking-wide text-zinc-500">
          {activeIndex + 1} / {images.length}
        </p>
      )}
    </>
  );

  return (
    <div className={`relative shrink-0 bg-black ${styles.stage}`}>
      <div
        id={carouselId}
        ref={carouselRef}
        className="image-carousel flex h-full w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const width = el.clientWidth || 1;
          const index = Math.round(el.scrollLeft / width);
          if (index !== activeIndex) setActiveIndex(index);
        }}
      >
        {images.map((src, index) => (
          <div key={`${src}-${index}`} className="h-full w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`${alt} ${index + 1}`}
              className={`h-full w-full ${styles.image}`}
            />
          </div>
        ))}
      </div>

      {dots}
      {styles.overlayDots && (
        <p className="pointer-events-none absolute top-4 right-4 z-10 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-zinc-500">
          {activeIndex + 1}/{images.length}
        </p>
      )}
    </div>
  );
}
