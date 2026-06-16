"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export function dismissKeyboard() {
  const active = document.activeElement;
  if (active instanceof HTMLElement) {
    active.blur();
  }
}

/** `.app-scroll` 内だけをスクロール（scrollIntoView による下方向の空洞を防ぐ） */
export function scrollToSearchResults(resultRef: RefObject<HTMLDivElement | null>) {
  const target = resultRef.current;
  if (!target) return;

  const scrollEl = target.closest(".app-scroll") as HTMLElement | null;
  if (!scrollEl) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const scrollMarginTop =
    Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;

  const scrollRect = scrollEl.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextTop =
    targetRect.top - scrollRect.top + scrollEl.scrollTop - scrollMarginTop;
  const maxTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
  const top = Math.min(Math.max(0, nextTop), maxTop);

  scrollEl.scrollTo({ top, behavior: "smooth" });

  // スムーズスクロール中も仮想リストの scrollTop を同期
  const syncScroll = () => {
    scrollEl.dispatchEvent(new Event("scroll", { bubbles: true }));
  };
  requestAnimationFrame(syncScroll);
  window.setTimeout(syncScroll, 120);
  window.setTimeout(syncScroll, 320);
}

/**
 * フィルター／検索キーが変わり、結果の読み込みが完了したタイミングで
 * 結果リスト先頭へスクロール・ハイライト・見出しフォーカスを行う。
 */
export function useSearchResultFeedback(
  triggerKey: string,
  ready: boolean
): {
  resultRef: RefObject<HTMLDivElement | null>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  highlighted: boolean;
} {
  const resultRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [highlighted, setHighlighted] = useState(false);
  const isInitial = useRef(true);
  const prevKey = useRef(triggerKey);
  const highlightTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;

    const changed = triggerKey !== prevKey.current;
    prevKey.current = triggerKey;

    if (isInitial.current) {
      isInitial.current = false;
      return;
    }

    if (!changed) return;

    dismissKeyboard();

    const frame = requestAnimationFrame(() => {
      scrollToSearchResults(resultRef);
      headingRef.current?.focus({ preventScroll: true });

      setHighlighted(true);
      if (highlightTimer.current) {
        window.clearTimeout(highlightTimer.current);
      }
      highlightTimer.current = window.setTimeout(() => {
        setHighlighted(false);
      }, 750);
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [triggerKey, ready]);

  useEffect(
    () => () => {
      if (highlightTimer.current) {
        window.clearTimeout(highlightTimer.current);
      }
    },
    []
  );

  return { resultRef, headingRef, highlighted };
}
