"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

import { usePurchase } from "@/contexts/PurchaseContext";
import type { FeedProduct } from "@/types/feed";

const ITEM_HEIGHT_ESTIMATE = 280;
const SCROLL_GAP_PX = 16;
const OVERSCAN_PX = 480;

interface ProductMasonryProps {
  products: FeedProduct[];
  total?: number;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

interface PlacedItem {
  product: FeedProduct;
  index: number;
  column: 0 | 1;
  top: number;
  height: number;
}

function buildLayout(
  products: FeedProduct[],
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
  const items: PlacedItem[] = [];

  for (let index = 0; index < products.length; index++) {
    const product = products[index];
    const column: 0 | 1 = colHeights[0] <= colHeights[1] ? 0 : 1;
    const itemHeight = heights.get(product.id) ?? heightEstimate;
    const top = colHeights[column];
    items.push({ product, index, column, top, height: itemHeight });
    colHeights[column] = top + itemHeight + SCROLL_GAP_PX;
  }

  const trailingGap =
    products.length > 0 ? SCROLL_GAP_PX : 0;
  const totalHeight = Math.max(colHeights[0], colHeights[1], 0) - trailingGap;

  return {
    items,
    totalHeight: Math.max(0, totalHeight),
  };
}

function MasonryCard({ product }: { product: FeedProduct }) {
  const { openPurchase } = usePurchase();
  const image = product.image_url ?? product.video_url;

  return (
    <button
      type="button"
      onClick={() => openPurchase(product)}
      aria-label={product.name}
      className="shop-masonry-item block w-full overflow-hidden rounded-2xl p-0 transition active:opacity-90"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          className="block h-auto w-full"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div className="aspect-square w-full bg-zinc-950" aria-hidden />
      )}
    </button>
  );
}

function MeasuredMasonryCard({
  product,
  onMeasure,
}: {
  product: FeedProduct;
  onMeasure: (id: number, height: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const report = () => {
      const height = el.offsetHeight;
      if (height > 0) onMeasure(product.id, height);
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => observer.disconnect();
  }, [onMeasure, product.id]);

  return (
    <div ref={ref}>
      <MasonryCard product={product} />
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
  products,
  hasMore,
  onLoadMore,
  loadingMore,
}: ProductMasonryProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerWidth = useStableWidth(wrapperRef);
  const { scrollTop, height: viewportHeight } = useAppScrollMasonry(wrapperRef);
  const heightsRef = useRef<Map<number, number>>(new Map());
  const [layoutVersion, setLayoutVersion] = useState(0);
  const layoutFrameRef = useRef(0);
  const loadMoreRef = useRef(onLoadMore);
  loadMoreRef.current = onLoadMore;

  const columnWidth =
    containerWidth > 0
      ? Math.floor((containerWidth - SCROLL_GAP_PX) / 2)
      : 0;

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

  const { items, totalHeight } = useMemo(
    () => buildLayout(products, heightsRef.current),
    // layoutVersion drives rebuild after height measurements
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, layoutVersion]
  );

  const viewStart = scrollTop - OVERSCAN_PX;
  const viewEnd = scrollTop + viewportHeight + OVERSCAN_PX;

  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) => item.top + item.height >= viewStart && item.top <= viewEnd
      ),
    [items, viewStart, viewEnd]
  );

  const handleLoadMore = useCallback(() => {
    loadMoreRef.current?.();
  }, []);

  useEffect(() => {
    if (!hasMore) return;
    const maxVisibleIndex = visibleItems.reduce(
      (max, item) => Math.max(max, item.index),
      -1
    );
    if (maxVisibleIndex >= products.length - 24) {
      handleLoadMore();
    }
  }, [hasMore, handleLoadMore, products.length, visibleItems]);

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
        {visibleItems.map((item) => (
          <div
            key={item.product.id}
            role="listitem"
            style={{
              position: "absolute",
              top: item.top,
              left: item.column * (columnWidth + SCROLL_GAP_PX),
              width: columnWidth,
            }}
          >
            <MeasuredMasonryCard
              product={item.product}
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

export function ProductMasonry({
  products,
  hasMore,
  onLoadMore,
  loadingMore,
}: ProductMasonryProps) {
  if (products.length === 0) return null;

  return (
    <VirtualMasonryGrid
      products={products}
      hasMore={hasMore}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
    />
  );
}
