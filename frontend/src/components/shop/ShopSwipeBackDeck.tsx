"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const COMMIT_RATIO = 0.28;
const MIN_COMMIT_PX = 56;
const VELOCITY_COMMIT = 0.45;
const LOCK_PX = 10;
const HORIZONTAL_BIAS = 1.15;
/** iOS/Android の画面端「戻る」ジェスチャーと競合しないよう左端を避ける */
const EDGE_GUARD_PX = 48;

function HomeReturnPreview({
  progress,
  exiting,
}: {
  progress: number;
  exiting: boolean;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-black px-6">
      <span
        className="mb-3 text-4xl text-[#E8D5A3] transition-transform duration-200"
        style={{ transform: `translateX(${(1 - progress) * 16}px)` }}
      >
        →
      </span>
      <p className="text-center text-lg font-bold text-[#E8D5A3]">ホーム</p>
      <p
        className="mt-6 text-center text-xs text-zinc-500"
        style={{ opacity: 0.35 + progress * 0.65 }}
      >
        {exiting ? "ホームへ移動中…" : "右にスワイプしてホームへ"}
      </p>
    </div>
  );
}

interface ShopSwipeBackDeckProps {
  children: ReactNode;
}

/** ショップ画面: 右スワイプでホームタブへ戻る */
export function ShopSwipeBackDeck({ children }: ShopSwipeBackDeckProps) {
  const router = useRouter();
  const deckRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [progressRatio, setProgressRatio] = useState(0);
  const navigatedRef = useRef(false);

  const dragX = useMotionValue(0);
  const shopX = useTransform(dragX, (v) => {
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
    locked: null as "h" | "v" | null,
  });

  useEffect(() => {
    const el = deckRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const snapBack = useCallback(() => {
    animate(dragX, 0, {
      type: "spring",
      stiffness: 420,
      damping: 36,
      mass: 0.85,
    });
    setProgressRatio(0);
  }, [dragX]);

  const commitToHome = useCallback(() => {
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
        router.push("/", { scroll: false });
      },
    });
  }, [dragX, exiting, router, width]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (exiting) return;
      if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) {
        return;
      }
      const rect = deckRef.current?.getBoundingClientRect();
      if (!rect) return;
      const localX = e.clientX - rect.left;
      if (localX < EDGE_GUARD_PX) return;

      gesture.current = {
        startX: e.clientX,
        startY: e.clientY,
        startTime: Date.now(),
        active: true,
        locked: null,
      };
    },
    [exiting]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!gesture.current.active || exiting) return;

      const dx = e.clientX - gesture.current.startX;
      const dy = e.clientY - gesture.current.startY;

      if (!gesture.current.locked) {
        if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        gesture.current.locked =
          Math.abs(dx) >= Math.abs(dy) * HORIZONTAL_BIAS ? "h" : "v";
      }

      if (gesture.current.locked === "v") return;

      if (gesture.current.locked === "h" && dx > 0) {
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
      if (!gesture.current.active) return;

      const dx = e.clientX - gesture.current.startX;
      const dt = Math.max(Date.now() - gesture.current.startTime, 1);
      const vx = dx / dt;
      const locked = gesture.current.locked;
      gesture.current.active = false;
      gesture.current.locked = null;
      setDragging(false);

      try {
        if (deckRef.current?.hasPointerCapture(e.pointerId)) {
          deckRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* released */
      }

      if (locked !== "h" || dx <= 0 || exiting) {
        snapBack();
        return;
      }

      const ratio = width > 0 ? dx / width : 0;
      if (
        ratio >= COMMIT_RATIO ||
        dx >= MIN_COMMIT_PX ||
        (vx >= VELOCITY_COMMIT && dx > 36)
      ) {
        commitToHome();
        return;
      }
      snapBack();
    },
    [commitToHome, exiting, snapBack, width]
  );

  const handlePointerCancel = useCallback(() => {
    gesture.current.active = false;
    gesture.current.locked = null;
    setDragging(false);
    if (!exiting) snapBack();
  }, [exiting, snapBack]);

  return (
    <>
      <motion.div
        className="pointer-events-none fixed inset-0 z-[4] mx-auto max-w-[450px]"
        style={{ opacity: edgeOpacity }}
        aria-hidden
      >
        <HomeReturnPreview progress={progressRatio} exiting={exiting} />
      </motion.div>

      <div
        ref={deckRef}
        className="relative min-h-full w-full"
        style={{ touchAction: dragging ? "none" : "pan-y pinch-zoom" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <motion.div
          className="relative min-h-full bg-zinc-950"
          style={{ x: shopX }}
        >
          {children}
        </motion.div>

        <motion.div
          className="pointer-events-none absolute inset-y-0 right-0 z-30 w-0.5 bg-[#C9A962]"
          style={{ opacity: edgeOpacity }}
        />
      </div>
    </>
  );
}
