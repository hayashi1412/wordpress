"use client";

import { useCallback, useEffect, useState } from "react";

interface ProductImageCarouselProps {
  images: string[];
  alt: string;
}

export function ProductImageCarousel({ images, alt }: ProductImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [images]);

  const goTo = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  if (images.length === 0) return null;

  if (images.length === 1) {
    return (
      <div className="relative h-[min(28dvh,300px)] w-full shrink-0 bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[0]}
          alt={alt}
          className="h-full w-full object-contain p-4"
        />
      </div>
    );
  }

  return (
    <div className="relative shrink-0 bg-zinc-900">
      <div
        className="image-carousel flex h-[min(28dvh,300px)] snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
              className="h-full w-full object-contain p-4"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-1.5 pb-3 pt-1">
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => {
              const carousel = document.querySelector(".image-carousel");
              if (carousel instanceof HTMLElement) {
                carousel.scrollTo({ left: index * carousel.clientWidth, behavior: "smooth" });
              }
              goTo(index);
            }}
            className={`h-1.5 rounded-full transition-all ${
              index === activeIndex ? "w-5 bg-[#C9A962]" : "w-1.5 bg-white/25"
            }`}
            aria-label={`画像 ${index + 1}`}
          />
        ))}
      </div>
      <p className="pb-2 text-center text-[10px] tracking-wide text-zinc-500">
        {activeIndex + 1} / {images.length}
      </p>
    </div>
  );
}
