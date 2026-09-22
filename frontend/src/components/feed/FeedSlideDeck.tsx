"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FeedProductMedia } from "./FeedProductMedia";
import { collectProductImages } from "@/lib/product-images";
import type { FeedProduct } from "@/types/feed";

/** ショップ遷移は右スワイプ */
export const SHOP_SWIPE_DIRECTION = "right" as const;

const COMMIT_RATIO = 0.28;
const MIN_COMMIT_PX = 56;
const VELOCITY_COMMIT = 0.45;
/** iOS/Android の画面端ジェスチャーと競合しないよう右端を避ける */
const EDGE_GUARD_PX = 48;
const LOCK_PX = 6;
const HORIZONTAL_BIAS = 0.9;

interface FeedSlideDeckProps {
  product: FeedProduct;
  isActive: boolean;
  shopId: number;
  shopName: string;
  onTap: () => void;
  onGoShop: () => void;
}

function ShopRevealAction({
  shopName,
  shopId,
  category,
  progress,
  exiting,
}: {
  shopName: string;
  shopId: number;
  category: string | null;
  progress: number;
  exiting: boolean;
}) {
  return (
    <div className="relative flex h-full w-full shrink-0 flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-black px-6">
      <span
        className="mb-3 text-4xl text-[#E8D5A3] transition-transform duration-200"
        style={{ transform: `translateX(${(1 - progress) * 16}px)` }}
      >
        →
      </span>
      <p className="text-center text-lg font-bold text-[#E8D5A3]">{shopName}</p>
      <p className="mt-2 text-center text-xs text-zinc-500">Shop #{shopId}</p>
      {category && (
        <p className="mt-2 text-center text-sm text-zinc-300">{category}</p>
      )}
      <p
        className="mt-6 text-center text-xs text-zinc-500"
        style={{ opacity: 0.35 + progress * 0.65 }}
      >
        {exiting ? "ショップへ移動中…" : "右にスワイプしてショップへ"}
      </p>
    </div>
  );
}

export function FeedSlideDeck({
  product,
  isActive,
  shopId,
  shopName,
  onTap,
  onGoShop,
}: FeedSlideDeckProps) {
  const deckRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(false);
  const navigatedRef = useRef(false);

  const images = collectProductImages(product);
  const hasMultipleImages = images.length > 1;

  /** 指の移動量（右スワイプで正）。商品レイヤーが右へスライドしてショップを露出 */
  const dragX = useMotionValue(0);
  const productX = useTransform(dragX, (v) => {
    const w = width || 0;
    return Math.max(0, Math.min(v, w));
  });
  const edgeOpacity = useTransform(dragX, (v) => {
    const p = width > 0 ? Math.min(Math.max(v / width, 0), 1) : 0;
    return p > 0.02 ? 0.25 + p * 0.75 : 0;
  });

  const gesture = useRef({
    startX: 0,
    startY: 0,
    startTime: 0,
    active: false,
    watching: false,
    locked: null as "h" | "v" | null,
  });

  const [progressRatio, setProgressRatio] = useState(0);

  useEffect(() => {
    const el = deckRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!isActive) {
      dragX.set(0);
      setDragging(false);
      setExiting(false);
      setProgressRatio(0);
      navigatedRef.current = false;
      gesture.current.active = false;
      gesture.current.watching = false;
    }
  }, [isActive, dragX]);

  const snapBack = useCallback(() => {
    animate(dragX, 0, {
      type: "spring",
      stiffness: 420,
      damping: 36,
      mass: 0.85,
    });
    setProgressRatio(0);
  }, [dragX]);

  const commitToShop = useCallback(() => {
    if (exiting || !width) return;
    setExiting(true);
    setDragging(false);
    animate(dragX, width, {
      type: "spring",
      stiffness: 320,
      damping: 32,
      onComplete: () => {
        if (navigatedRef.current) return;
        navigatedRef.current = true;
        onGoShop();
      },
    });
  }, [dragX, exiting, onGoShop, width]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!isActive || exiting) return;
      if ((e.target as HTMLElement).closest("button, a")) return;
      const rect = deckRef.current?.getBoundingClientRect();
      if (!rect) return;
      const localX = e.clientX - rect.left;
      if (localX > rect.width - EDGE_GUARD_PX) return;

      gesture.current = {
        startX: e.clientX,
        startY: e.clientY,
        startTime: Date.now(),
        active: !hasMultipleImages,
        watching: hasMultipleImages,
        locked: null,
      };
    },
    [isActive, exiting, hasMultipleImages]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if ((!gesture.current.active && !gesture.current.watching) || exiting) return;

      const dx = e.clientX - gesture.current.startX;
      const dy = e.clientY - gesture.current.startY;

      if (!gesture.current.locked) {
        if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        gesture.current.locked =
          Math.abs(dx) >= Math.abs(dy) * HORIZONTAL_BIAS ? "h" : "v";
      }

      if (gesture.current.locked === "v") {
        gesture.current.watching = false;
        return;
      }

      if (gesture.current.locked === "h" && dx < 0) {
        gesture.current.active = false;
        gesture.current.watching = false;
        gesture.current.locked = null;
        setDragging(false);
        return;
      }

      if (gesture.current.locked === "h" && dx > 0) {
        if (gesture.current.watching) {
          gesture.current.watching = false;
          gesture.current.active = true;
        }
        e.preventDefault();
        if (!deckRef.current?.hasPointerCapture(e.pointerId)) {
          deckRef.current?.setPointerCapture(e.pointerId);
        }
        setDragging(true);
        const next = Math.min(dx, width || dx);
        dragX.set(next);
        setProgressRatio(width > 0 ? next / width : 0);
      }
    },
    [dragX, exiting, width]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!gesture.current.active && !gesture.current.watching) return;

      const dx = e.clientX - gesture.current.startX;
      const dt = Math.max(Date.now() - gesture.current.startTime, 1);
      const vx = dx / dt;
      const locked = gesture.current.locked;
      const wasActive = gesture.current.active;
      gesture.current.active = false;
      gesture.current.watching = false;
      gesture.current.locked = null;
      setDragging(false);

      try {
        if (deckRef.current?.hasPointerCapture(e.pointerId)) {
          deckRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* released */
      }

      if (!wasActive || locked !== "h" || dx <= 0 || exiting) {
        if (wasActive) snapBack();
        return;
      }

      const ratio = width > 0 ? dx / width : 0;
      if (
        ratio >= COMMIT_RATIO ||
        dx >= MIN_COMMIT_PX ||
        (vx >= VELOCITY_COMMIT && dx > 36)
      ) {
        commitToShop();
        return;
      }
      snapBack();
    },
    [commitToShop, exiting, snapBack, width]
  );

  const handlePointerCancel = useCallback(() => {
    gesture.current.active = false;
    gesture.current.watching = false;
    gesture.current.locked = null;
    setDragging(false);
    if (!exiting) snapBack();
  }, [exiting, snapBack]);

  const onMediaTap = useCallback(() => {
    if (Math.abs(dragX.get()) > 12 || exiting || dragging) return;
    onTap();
  }, [dragX, dragging, exiting, onTap]);

  const renderShopAction: ReactNode = (
    <ShopRevealAction
      shopName={shopName}
      shopId={shopId}
      category={product.category}
      progress={progressRatio}
      exiting={exiting}
    />
  );

  return (
    <div
      ref={deckRef}
      className="feed-deck relative z-[1] h-full w-full overflow-hidden"
      style={{ touchAction: "pan-y pinch-zoom" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div className="absolute inset-0 z-0">{renderShopAction}</div>

      <motion.div className="absolute inset-0 z-10" style={{ x: productX }}>
        <FeedProductMedia
          product={product}
          isActive={isActive}
          onTap={onMediaTap}
          swipeHandledByDeck
          shopSwipeActive={dragging || progressRatio > 0.02}
        />
      </motion.div>

      <motion.div
        className="pointer-events-none absolute inset-y-0 right-0 z-30 w-0.5 bg-[#C9A962]"
        style={{ opacity: edgeOpacity }}
      />
    </div>
  );
}
