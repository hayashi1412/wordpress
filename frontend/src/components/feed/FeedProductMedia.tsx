"use client";

import { animate, motion, useMotionValue } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaPlayer } from "./MediaPlayer";
import { collectProductImages, isVideoUrl } from "@/lib/product-images";
import type { FeedProduct } from "@/types/feed";

const IMAGE_SWIPE_MIN = 20;
const IMAGE_COMMIT_RATIO = 0.08;
const IMAGE_VELOCITY_COMMIT = -0.18;
const LOCK_PX = 4;
/** 縦スクロールより横方向を優先しやすくする（小さいほど横判定が早い） */
const HORIZONTAL_BIAS = 0.55;

interface FeedProductMediaProps {
  product: FeedProduct;
  isActive: boolean;
  onTap: () => void;
  imageIndex?: number;
  onImageIndexChange?: (index: number) => void;
  swipeHandledByDeck?: boolean;
  enableImageSwipe?: boolean;
  shopSwipeActive?: boolean;
}

export function FeedProductMedia({
  product,
  isActive,
  onTap,
  imageIndex: controlledImageIndex,
  onImageIndexChange,
  swipeHandledByDeck = false,
  enableImageSwipe = true,
  shopSwipeActive = false,
}: FeedProductMediaProps) {
  const images = collectProductImages(product);
  const videoSrc =
    product.video_url && isVideoUrl(product.video_url) ? product.video_url : null;
  const [internalImageIndex, setInternalImageIndex] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState<Set<string>>(() => new Set());
  const [retryToken, setRetryToken] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [slideWidth, setSlideWidth] = useState(0);
  const carouselX = useMotionValue(0);
  const gesture = useRef({
    startX: 0,
    startY: 0,
    startTime: 0,
    active: false,
    locked: null as "h" | "v" | null,
    moved: false,
  });

  const isControlled = controlledImageIndex !== undefined;
  const imageIndex = isControlled ? controlledImageIndex : internalImageIndex;
  const setImageIndex = useCallback(
    (next: number | ((prev: number) => number)) => {
      if (isControlled) {
        const resolved =
          typeof next === "function" ? next(controlledImageIndex ?? 0) : next;
        onImageIndexChange?.(resolved);
      } else {
        setInternalImageIndex(next);
      }
    },
    [controlledImageIndex, isControlled, onImageIndexChange]
  );

  const displayImages = images.length > 0 ? images : [];
  const safeIndex = Math.min(imageIndex, Math.max(0, displayImages.length - 1));
  const currentImage = displayImages[safeIndex] ?? product.image_url;
  const hasMultipleImages = displayImages.length > 1;

  const useDeckCarousel = swipeHandledByDeck && hasMultipleImages;
  const canSwipeImages =
    !swipeHandledByDeck &&
    enableImageSwipe &&
    !shopSwipeActive &&
    hasMultipleImages;

  useEffect(() => {
    if (!isControlled) setInternalImageIndex(0);
    setFailedSrcs(new Set());
  }, [isControlled, product.id]);

  const markImageFailed = useCallback((src: string) => {
    setFailedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }, []);

  const retryImage = useCallback((e: React.MouseEvent, src: string) => {
    e.stopPropagation();
    setFailedSrcs((prev) => {
      if (!prev.has(src)) return prev;
      const next = new Set(prev);
      next.delete(src);
      return next;
    });
    setRetryToken((t) => t + 1);
  }, []);

  const renderFeedImage = (src: string, alt: string, className: string) => {
    if (failedSrcs.has(src)) {
      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-900 px-6 text-center">
          <p className="text-xs text-zinc-300">画像を読み込めませんでした</p>
          <button
            type="button"
            onClick={(e) => retryImage(e, src)}
            className="pointer-events-auto rounded-full border border-[#C9A962]/50 bg-[#C9A962]/20 px-4 py-1.5 text-xs font-semibold text-[#E8D5A3]"
          >
            再試行
          </button>
        </div>
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={`${src}-${retryToken}`}
        src={src}
        alt={alt}
        loading={isActive ? "eager" : "lazy"}
        decoding="async"
        onError={() => markImageFailed(src)}
        className={className}
        draggable={false}
      />
    );
  };

  useEffect(() => {
    carouselX.set(0);
  }, [carouselX, product.id]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setSlideWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const snapCarousel = useCallback(
    (index: number, animated = true) => {
      if (!slideWidth) return;
      const target = -index * slideWidth;
      if (animated) {
        animate(carouselX, target, {
          type: "spring",
          stiffness: 360,
          damping: 30,
          mass: 0.75,
        });
      } else {
        carouselX.set(target);
      }
    },
    [carouselX, slideWidth]
  );

  useEffect(() => {
    if (!useDeckCarousel || !slideWidth || gesture.current.active) return;
    snapCarousel(safeIndex, false);
  }, [safeIndex, slideWidth, snapCarousel, useDeckCarousel]);

  const goNextImage = useCallback(() => {
    if (displayImages.length <= 1) return;
    setImageIndex((i) => Math.min(i + 1, displayImages.length - 1));
  }, [displayImages.length, setImageIndex]);

  const goPrevImage = useCallback(() => {
    if (displayImages.length <= 1) return;
    setImageIndex((i) => Math.max(i - 1, 0));
  }, [setImageIndex]);

  const handleDeckCarouselDown = (e: React.PointerEvent) => {
    if (!useDeckCarousel || !isActive || shopSwipeActive) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    gesture.current = {
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      active: true,
      locked: null,
      moved: false,
    };
  };

  const lockCarouselDirection = (dx: number, dy: number) => {
    if (gesture.current.locked) return;
    if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
    if (Math.abs(dy) >= LOCK_PX && Math.abs(dy) > Math.abs(dx)) {
      gesture.current.locked = "v";
      return;
    }
    if (dx < -LOCK_PX && Math.abs(dx) >= Math.abs(dy) * HORIZONTAL_BIAS) {
      gesture.current.locked = "h";
      return;
    }
    if (dx > LOCK_PX && Math.abs(dx) >= Math.abs(dy) * HORIZONTAL_BIAS) {
      gesture.current.active = false;
      gesture.current.locked = null;
      return;
    }
    if (Math.abs(dx) >= Math.abs(dy) * HORIZONTAL_BIAS) {
      gesture.current.locked = "h";
    } else {
      gesture.current.locked = "v";
    }
  };

  const handleDeckCarouselMove = (e: React.PointerEvent) => {
    if (!gesture.current.active || !useDeckCarousel || !slideWidth) return;

    const dx = e.clientX - gesture.current.startX;
    const dy = e.clientY - gesture.current.startY;

    lockCarouselDirection(dx, dy);

    if (!gesture.current.active) return;

    if (gesture.current.locked === "v") {
      gesture.current.active = false;
      return;
    }

    if (gesture.current.locked === "h" && dx > 0) {
      gesture.current.active = false;
      gesture.current.locked = null;
      return;
    }

    if (gesture.current.locked === "h" && dx <= 0) {
      e.preventDefault();
      e.stopPropagation();
      gesture.current.moved = true;
      if (!containerRef.current?.hasPointerCapture(e.pointerId)) {
        containerRef.current?.setPointerCapture(e.pointerId);
      }
      const atLast = safeIndex >= displayImages.length - 1;
      const resisted = atLast ? dx * 0.4 : dx;
      carouselX.set(-safeIndex * slideWidth + resisted);
    }
  };

  const handleDeckCarouselUp = (e: React.PointerEvent) => {
    if (!gesture.current.active || !useDeckCarousel) return;

    const dx = e.clientX - gesture.current.startX;
    const dt = Math.max(Date.now() - gesture.current.startTime, 1);
    const vx = dx / dt;
    const locked = gesture.current.locked;
    const moved = gesture.current.moved;
    gesture.current.active = false;
    gesture.current.locked = null;

    try {
      if (containerRef.current?.hasPointerCapture(e.pointerId)) {
        containerRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* released */
    }

    if (locked === "h" && dx < 0 && slideWidth > 0) {
      e.stopPropagation();
      const commit =
        Math.abs(dx) >= IMAGE_SWIPE_MIN ||
        Math.abs(dx) / slideWidth >= IMAGE_COMMIT_RATIO ||
        (vx <= IMAGE_VELOCITY_COMMIT && Math.abs(dx) > 10);

      if (commit && safeIndex < displayImages.length - 1) {
        const nextIndex = safeIndex + 1;
        setImageIndex(nextIndex);
        snapCarousel(nextIndex);
      } else {
        snapCarousel(safeIndex);
      }
      return;
    }

    if (locked === "h" && dx < 0) {
      snapCarousel(safeIndex);
      return;
    }

    if (!moved && locked !== "h") {
      onTap();
    }
  };

  const handleDeckCarouselCancel = () => {
    if (!gesture.current.active) return;
    gesture.current.active = false;
    gesture.current.locked = null;
    snapCarousel(safeIndex);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canSwipeImages) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    gesture.current = {
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      active: true,
      locked: null,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!gesture.current.active) return;
    const dx = e.clientX - gesture.current.startX;
    const dy = e.clientY - gesture.current.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) gesture.current.moved = true;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!gesture.current.active) return;
    const dx = e.clientX - gesture.current.startX;
    const dy = e.clientY - gesture.current.startY;
    gesture.current.active = false;

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* released */
    }

    const horizontal = Math.abs(dx) > Math.abs(dy) * 1.15;
    if (horizontal && gesture.current.moved) {
      if (dx <= -IMAGE_SWIPE_MIN) goNextImage();
      else if (dx >= IMAGE_SWIPE_MIN) goPrevImage();
      return;
    }

    if (!gesture.current.moved) onTap();
  };

  const handlePointerCancel = () => {
    gesture.current.active = false;
  };

  const renderDots = () =>
    hasMultipleImages && (useDeckCarousel || !swipeHandledByDeck) ? (
      <div className="pointer-events-none absolute bottom-28 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
        {displayImages.map((_, i) => (
          <span
            key={i}
            className={`h-1 rounded-full transition-all ${
              i === safeIndex ? "w-4 bg-white" : "w-1 bg-white/40"
            }`}
          />
        ))}
      </div>
    ) : null;

  if (videoSrc) {
    return (
      <div
        className="feed-media-fill"
        onClick={() => !shopSwipeActive && onTap()}
        role="presentation"
      >
        <MediaPlayer
          src={videoSrc}
          isActive={isActive}
          alt={product.name}
          fillContainer
          objectFit="cover"
        />
      </div>
    );
  }

  if (useDeckCarousel && slideWidth > 0) {
    return (
      <div
        ref={containerRef}
        className="feed-media-fill overflow-hidden"
        style={{ touchAction: "pan-y pinch-zoom" }}
        onPointerDown={handleDeckCarouselDown}
        onPointerMove={handleDeckCarouselMove}
        onPointerUp={handleDeckCarouselUp}
        onPointerCancel={handleDeckCarouselCancel}
        role="presentation"
      >
        <motion.div
          className="flex h-full will-change-transform"
          style={{
            x: carouselX,
            width: displayImages.length * slideWidth,
          }}
        >
          {displayImages.map((src, i) => (
            <div
              key={`${product.id}-${i}-${src}`}
              className="relative h-full shrink-0 bg-zinc-900"
              style={{ width: slideWidth }}
            >
              {renderFeedImage(
                src,
                `${product.name} ${i + 1}`,
                `absolute inset-0 h-full w-full object-cover object-center ${
                  isActive ? "opacity-100" : "opacity-80"
                }`
              )}
            </div>
          ))}
        </motion.div>
        {renderDots()}
      </div>
    );
  }

  if (useDeckCarousel) {
    return (
      <div ref={containerRef} className="feed-media-fill overflow-hidden" role="presentation">
        {currentImage
          ? renderFeedImage(
              currentImage,
              product.name,
              `absolute inset-0 h-full w-full object-cover object-center ${
                isActive ? "opacity-100" : "opacity-80"
              }`
            )
          : null}
        {renderDots()}
      </div>
    );
  }

  if (!canSwipeImages) {
    return (
      <div
        className="feed-media-fill cursor-pointer"
        onClick={() => !shopSwipeActive && onTap()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onTap();
          }
        }}
      >
        {currentImage ? (
          renderFeedImage(
            currentImage,
            product.name,
            `absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
              isActive ? "opacity-100" : "opacity-80"
            }`
          )
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-900 text-xs text-zinc-400">
            画像がありません
          </div>
        )}
        {renderDots()}
      </div>
    );
  }

  return (
    <div
      className="feed-media-fill"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      role="presentation"
    >
      {currentImage ? (
        renderFeedImage(
          currentImage,
          product.name,
          `absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
            isActive ? "opacity-100" : "opacity-80"
          }`
        )
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900 text-xs text-zinc-400">
          画像がありません
        </div>
      )}
      {renderDots()}
    </div>
  );
}
