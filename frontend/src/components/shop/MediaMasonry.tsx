"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

const ITEM_HEIGHT_ESTIMATE = 280;
const SCROLL_GAP_PX = 16;
const OVERSCAN_PX = 480;

export interface MediaMasonryItem {
  id: number;
  imageUrl: string | null;
  label: string;
  badge?: string;
}

interface MediaMasonryProps {
  items: MediaMasonryItem[];
  onItemClick: (id: number) => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

interface PlacedItem {
  item: MediaMasonryItem;
  index: number;
  column: 0 | 1;
  top: number;
  height: number;
}

function buildLayout(
  items: MediaMasonryItem[],
  heights: Map<number, number>
): { items: PlacedItem[]; totalHeight: number } {
  const measuredHeights = [...heights.values()];
  const heightEstimate =
    measuredHeights.length > 0
      ? Math.round(
          measuredHeights.reduce((sum, value) => sum + value, 0) /
            measuredHeights.length
        )
      : ITEM_HEIGHT_ESTIMATE;

  const colHeights: [number, number] = [0, 0];
  const placed: PlacedItem[] = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const column: 0 | 1 = colHeights[0] <= colHeights[1] ? 0 : 1;
    const itemHeight = heights.get(item.id) ?? heightEstimate;
    const top = colHeights[column];
    placed.push({ item, index, column, top, height: itemHeight });
    colHeights[column] = top + itemHeight + SCROLL_GAP_PX;
  }

  const trailingGap = items.length > 0 ? SCROLL_GAP_PX : 0;
  const totalHeight = Math.max(colHeights[0], colHeights[1], 0) - trailingGap;

  return {
    items: placed,
    totalHeight: Math.max(0, totalHeight),
  };
}

function MasonryCard({
  item,
  onItemClick,
}: {
  item: MediaMasonryItem;
  onItemClick: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onItemClick(item.id)}
      aria-label={item.label}
      className="shop-masonry-item relative block w-full overflow-hidden rounded-2xl p-0 transition active:opacity-90"
    >
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt=""
          className="block h-auto w-full"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center bg-zinc-100 p-3 text-center text-[10px] leading-snug text-zinc-500">
          {item.label}
        </div>
      )}
      {item.badge && (
        <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[9px] text-zinc-100">
          {item.badge}
        </span>
      )}
    </button>
  );
}

function MeasuredMasonryCard({
  item,
  onItemClick,
  onMeasure,
}: {
  item: MediaMasonryItem;
  onItemClick: (id: number) => void;
  onMeasure: (id: number, height: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const report = () => {
      const height = el.offsetHeight;
      if (height > 0) onMeasure(item.id, height);
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => observer.disconnect();
  }, [item.id, onMeasure]);

  return (
    <div ref={ref}>
      <MasonryCard item={item} onItemClick={onItemClick} />
    </div>
  );
}

function useStableWidth(wrapperRef: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const measure = () => {
      const next = Math.round(wrapper.getBoundingClientRect().width);
      if (next <= 0) return;
      setWidth((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(wrapper);
    window.addEventListener("resize", measure);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [wrapperRef]);

  return width;
}

function useAppScrollMasonry(wrapperRef: RefObject<HTMLDivElement | null>) {
  const [metrics, setMetrics] = useState({ scrollTop: 0, height: 600 });

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const scrollEl = wrapper?.closest(".app-scroll") as HTMLElement | null;
    if (!wrapper || !scrollEl) return;

    let frame = 0;

    const updateScroll = () => {
      const masonryTop =
        wrapper.getBoundingClientRect().top -
        scrollEl.getBoundingClientRect().top +
        scrollEl.scrollTop;

      setMetrics({
        scrollTop: Math.max(0, scrollEl.scrollTop - masonryTop),
        height: scrollEl.clientHeight,
      });
    };

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        updateScroll();
      });
    };

    updateScroll();
    scrollEl.addEventListener("scroll", onScroll, { passive: true });

    const layoutObserver = new ResizeObserver(onScroll);
    layoutObserver.observe(wrapper);
    layoutObserver.observe(scrollEl);
    window.addEventListener("resize", onScroll);

    return () => {
      scrollEl.removeEventListener("scroll", onScroll);
      layoutObserver.disconnect();
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [wrapperRef]);

  return metrics;
}

function LoadMoreSentinel({
  onLoadMore,
  enabled,
}: {
  onLoadMore?: () => void;
  enabled: boolean;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || !onLoadMore) return;

    const sentinel = sentinelRef.current;
    const scrollEl = sentinel?.closest(".app-scroll") as HTMLElement | null;
    if (!sentinel || !scrollEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { root: scrollEl, threshold: 0, rootMargin: "800px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, onLoadMore]);

  return <div ref={sentinelRef} className="h-px w-full shrink-0" aria-hidden />;
}

function VirtualMasonryGrid({
  items,
  onItemClick,
  hasMore,
  onLoadMore,
  loadingMore,
}: MediaMasonryProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerWidth = useStableWidth(wrapperRef);
  const { scrollTop, height: viewportHeight } = useAppScrollMasonry(wrapperRef);
  const heightsRef = useRef<Map<number, number>>(new Map());
  const [layoutVersion, setLayoutVersion] = useState(0);
  const layoutFrameRef = useRef(0);
  const loadMoreRef = useRef(onLoadMore);
  loadMoreRef.current = onLoadMore;

  const columnWidth =
    containerWidth > 0 ? Math.floor((containerWidth - SCROLL_GAP_PX) / 2) : 0;

  const requestLayoutUpdate = useCallback(() => {
    if (layoutFrameRef.current) return;
    layoutFrameRef.current = requestAnimationFrame(() => {
      layoutFrameRef.current = 0;
      setLayoutVersion((value) => value + 1);
    });
  }, []);

  const handleMeasure = useCallback(
    (id: number, measuredHeight: number) => {
      const prev = heightsRef.current.get(id);
      if (prev !== undefined && Math.abs(prev - measuredHeight) <= 2) return;
      heightsRef.current.set(id, measuredHeight);
      requestLayoutUpdate();
    },
    [requestLayoutUpdate]
  );

  const { items: placedItems, totalHeight } = useMemo(
    () => buildLayout(items, heightsRef.current),
    // layoutVersion drives rebuild after height measurements
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, layoutVersion]
  );

  const viewStart = scrollTop - OVERSCAN_PX;
  const viewEnd = scrollTop + viewportHeight + OVERSCAN_PX;

  const visibleItems = useMemo(
    () =>
      placedItems.filter(
        (item) => item.top + item.height >= viewStart && item.top <= viewEnd
      ),
    [placedItems, viewStart, viewEnd]
  );

  const handleLoadMore = useCallback(() => {
    loadMoreRef.current?.();
  }, []);

  useEffect(() => {
    if (!hasMore || loadingMore) return;
    const maxVisibleIndex = visibleItems.reduce(
      (max, item) => Math.max(max, item.index),
      -1
    );
    if (items.length > 0 && maxVisibleIndex >= items.length - 8) {
      handleLoadMore();
    }
  }, [hasMore, loadingMore, handleLoadMore, items.length, visibleItems]);

  if (columnWidth <= 0) {
    return <div ref={wrapperRef} className="shop-masonry-measure w-full" />;
  }

  return (
    <div ref={wrapperRef} className="w-full">
      <div
        className="shop-masonry-virtual"
        style={{ height: totalHeight, width: containerWidth }}
        role="list"
      >
        {visibleItems.map((placed) => (
          <div
            key={placed.item.id}
            role="listitem"
            style={{
              position: "absolute",
              top: placed.top,
              left: placed.column * (columnWidth + SCROLL_GAP_PX),
              width: columnWidth,
            }}
          >
            <MeasuredMasonryCard
              item={placed.item}
              onItemClick={onItemClick}
              onMeasure={handleMeasure}
            />
          </div>
        ))}
      </div>

      <LoadMoreSentinel onLoadMore={handleLoadMore} enabled={Boolean(hasMore)} />

      {loadingMore && (
        <p className="pb-2 pt-4 text-center text-sm leading-relaxed text-zinc-400">
          読み込み中…
        </p>
      )}
    </div>
  );
}

export function MediaMasonry({
  items,
  onItemClick,
  hasMore,
  onLoadMore,
  loadingMore,
}: MediaMasonryProps) {
  if (items.length === 0) return null;

  return (
    <VirtualMasonryGrid
      items={items}
      onItemClick={onItemClick}
      hasMore={hasMore}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
    />
  );
}
