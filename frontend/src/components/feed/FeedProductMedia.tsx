"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MediaPlayer } from "./MediaPlayer";
import { collectProductImages, isVideoUrl } from "@/lib/product-images";
import type { FeedProduct } from "@/types/feed";

const IMAGE_SWIPE_MIN = 44;

interface FeedProductMediaProps {
  product: FeedProduct;
  isActive: boolean;
  onTap: () => void;
  /** 親が imageIndex を管理する場合 */
  imageIndex?: number;
  onImageIndexChange?: (index: number) => void;
  /** 親デッキが横スワイプ（画像・ショップ）を処理する */
  swipeHandledByDeck?: boolean;
  /** @deprecated swipeHandledByDeck を使用 */
  enableImageSwipe?: boolean;
  /** 親デッキがショップスワイプ中 */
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
  const gesture = useRef({
    startX: 0,
    startY: 0,
    active: false,
    moved: false,
  });

  const isControlled = controlledImageIndex !== undefined;
  const imageIndex = isControlled ? controlledImageIndex : internalImageIndex;
  const setImageIndex = useCallback(
    (next: number | ((prev: number) => number)) => {
      if (isControlled) {
        const resolved =
          typeof next === "function" ? next(controlledImageIndex) : next;
        onImageIndexChange?.(resolved);
      } else {
        setInternalImageIndex(next);
      }
    },
    [controlledImageIndex, isControlled, onImageIndexChange]
  );

  useEffect(() => {
    if (!isControlled) setInternalImageIndex(0);
  }, [isControlled, product.id]);

  const displayImages = images.length > 0 ? images : [];
  const safeIndex = Math.min(imageIndex, Math.max(0, displayImages.length - 1));
  const currentImage = displayImages[safeIndex] ?? product.image_url;

  const goNextImage = useCallback(() => {
    if (displayImages.length <= 1) return;
    setImageIndex((i) => (i + 1) % displayImages.length);
  }, [displayImages.length]);

  const goPrevImage = useCallback(() => {
    if (displayImages.length <= 1) return;
    setImageIndex((i) => (i - 1 + displayImages.length) % displayImages.length);
  }, [displayImages.length]);

  const canSwipeImages =
    !swipeHandledByDeck &&
    enableImageSwipe &&
    !shopSwipeActive &&
    displayImages.length > 1;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canSwipeImages) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    gesture.current = {
      startX: e.clientX,
      startY: e.clientY,
      active: true,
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
          objectFit="contain"
        />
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
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentImage}
            alt={product.name}
            className={`absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-500 ${
              isActive ? "opacity-100" : "opacity-80"
            }`}
            draggable={false}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-xs text-zinc-500">
            No media
          </div>
        )}
        {displayImages.length > 1 && (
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
        )}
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
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={currentImage}
          alt={product.name}
          className={`absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-500 ${
            isActive ? "opacity-100" : "opacity-80"
          }`}
          draggable={false}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-xs text-zinc-500">
          No media
        </div>
      )}

      {displayImages.length > 1 && (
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
      )}
    </div>
  );
}
