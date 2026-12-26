"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { dismissKeyboard, useSearchResultFeedback } from "@/hooks/useSearchResultFeedback";
import { getFeedProducts } from "@/lib/products";
import { categoryExplorePath } from "@/lib/categories";
import { tagExplorePath } from "@/lib/tags";
import type { CategoryItem, FeedProduct, TagItem } from "@/types/feed";

import { CategoryTile } from "./CategoryTile";
import { ProductMasonry } from "./ProductMasonry";
import { TagTile } from "./TagTile";
const PAGE_SIZE = 40;

interface ShopClientProps {
  initialCategories: CategoryItem[];
  initialTags: TagItem[];
  initialProducts: FeedProduct[];
  initialTotal: number;
  ssrCategory?: string;
  ssrTag?: string;
}

export function ShopClient({
  initialCategories,
  initialTags,
  initialProducts,
  initialTotal,
  ssrCategory = "",
  ssrTag = "",
}: ShopClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "";
  const initialTag = (searchParams.get("tag") ?? "").replace(/^#/, "").trim();
  const ssrKey = `${ssrCategory}|${ssrTag}`;

  const [categories] = useState(initialCategories);
  const [tags] = useState(initialTags);
  const [products, setProducts] = useState(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedTag, setSelectedTag] = useState(initialTag);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingMoreRef = useRef(false);
  const skipRef = useRef(initialProducts.length);
  const ssrConsumedRef = useRef(false);

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setSelectedTag(initialTag);
  }, [initialCategory, initialTag]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    setProducts([]);
    setTotal(0);
    skipRef.current = 0;
    try {
      const data = await getFeedProducts({
        limit: PAGE_SIZE,
        skip: 0,
        sort: "recommended",
        category: selectedCategory || undefined,
        tag: selectedTag || undefined,
      });
      setProducts(data.items);
      setTotal(data.total);
      skipRef.current = data.items.length;
    } catch {
      setError("商品を読み込めませんでした");
      setProducts([]);
      setTotal(0);
      skipRef.current = 0;
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedTag]);

  useEffect(() => {
    const filterKey = `${selectedCategory}|${selectedTag}`;
    if (
      filterKey === ssrKey &&
      (initialProducts.length > 0 || initialTotal === 0) &&
      !ssrConsumedRef.current
    ) {
      ssrConsumedRef.current = true;
      skipRef.current = initialProducts.length;
      setProducts(initialProducts);
      setTotal(initialTotal);
      setLoading(false);
      return;
    }
    void loadInitial();
  }, [selectedCategory, selectedTag, loadInitial, ssrKey, initialProducts, initialTotal]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || loading) return;

    const skip = skipRef.current;
    if (skip >= total) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError(null);

    try {
      const data = await getFeedProducts({
        limit: PAGE_SIZE,
        skip,
        sort: "recommended",
        category: selectedCategory || undefined,
        tag: selectedTag || undefined,
      });

      setTotal(data.total);

      if (data.items.length === 0) {
        skipRef.current = data.total;
        return;
      }

      skipRef.current += data.items.length;

      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const next = data.items.filter((p) => !seen.has(p.id));
        return next.length > 0 ? [...prev, ...next] : prev;
      });
    } catch {
      setError("続きの商品を読み込めませんでした");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loading, selectedCategory, selectedTag, total]);

  const filterLabel =
    selectedCategory || (selectedTag ? `#${selectedTag}` : null);

  const hasMore = products.length < total;
  const filterKey = `${selectedCategory}|${selectedTag}`;
  const productBackHref = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedCategory) params.set("category", selectedCategory);
    if (selectedTag) params.set("tag", selectedTag);
    const qs = params.toString();
    return qs ? `/categories?${qs}` : "/categories";
  }, [selectedCategory, selectedTag]);
  const { resultRef, headingRef, highlighted } = useSearchResultFeedback(
    filterKey,
    !loading
  );

  const handleCategorySelect = (name: string) => {
    dismissKeyboard();
    router.push(categoryExplorePath(name));
  };

  const handleTagSelect = (slug: string) => {
    dismissKeyboard();
    router.push(tagExplorePath(slug));
  };

  const handleClearFilter = () => {
    dismissKeyboard();
    setSelectedCategory("");
    setSelectedTag("");
  };

  return (
    <PageShell title="Shopping" subtitle="ショッピング" variant="tab">
        <section className="page-section">
          <h2 className="mb-4 text-xs font-semibold tracking-[0.2em] text-[#C9A962] uppercase">
            Category
          </h2>
          <div className="grid grid-cols-3 gap-[var(--space-gap-lg)]">
            {categories.map((cat) => (
              <CategoryTile
                key={cat.slug}
                category={cat}
                selected={selectedCategory === cat.name}
                onSelect={() => handleCategorySelect(cat.name)}
              />
            ))}
          </div>
        </section>

        {tags.length > 0 && (
          <section className="page-section">
            <h2 className="mb-4 text-xs font-semibold tracking-[0.2em] text-[#C9A962] uppercase">
              Tags
            </h2>
            <div className="flex gap-[var(--space-gap-lg)] overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {tags.map((tag) => (
                <TagTile
                  key={tag.slug}
                  tag={tag}
                  selected={selectedTag === tag.slug}
                  onSelect={() => handleTagSelect(tag.slug)}
                />
              ))}
            </div>
          </section>
        )}

        <section
          aria-live="polite"
          aria-atomic="true"
          className={`shop-results-section rounded-2xl ${highlighted ? "shop-results-flash" : ""}`}
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="text-xs font-semibold tracking-[0.2em] text-[#C9A962] uppercase outline-none"
              >
                Pick up
              </h2>
            </div>
            {filterLabel && (
              <button
                type="button"
                onClick={handleClearFilter}
                className="shrink-0 text-xs leading-relaxed text-zinc-500 underline hover:text-[#A88632]"
              >
                絞り込み解除
              </button>
            )}
          </div>
          {filterLabel && (
            <p className="mb-5 text-sm leading-relaxed text-zinc-400">
              表示中:{" "}
              <span className="font-medium text-[#A88632]">{filterLabel}</span>
            </p>
          )}

          <div
            ref={resultRef}
            className="search-result-container search-result-list"
          >
            {loading && (
              <p className="py-10 text-center text-sm leading-relaxed text-zinc-400">
                読み込み中…
              </p>
            )}

            {error && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-relaxed text-rose-700">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void (products.length > 0 ? loadMore() : loadInitial())}
                  className="shrink-0 text-xs font-semibold underline"
                >
                  再試行
                </button>
              </div>
            )}

            {!loading && !error && products.length === 0 && (
              <p className="py-10 text-center text-sm leading-relaxed text-zinc-400">
                該当する商品がありません
              </p>
            )}

            {!loading && !error && products.length > 0 && (
              <ProductMasonry
                key={`${selectedCategory}-${selectedTag}`}
                products={products}
                backHref={productBackHref}
                total={total}
                hasMore={hasMore}
                onLoadMore={hasMore ? loadMore : undefined}
                loadingMore={loadingMore}
              />
            )}
          </div>
        </section>
      </PageShell>
  );
}
