"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import { PurchaseSheet } from "@/components/purchase/PurchaseSheet";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { PageShell } from "@/components/layout/PageShell";
import { dismissKeyboard, useSearchResultFeedback } from "@/hooks/useSearchResultFeedback";
import { formatProductListCount } from "@/lib/format";
import { getCategories, getFeedProducts, getTags } from "@/lib/products";
import type { CategoryItem, FeedProduct, TagItem } from "@/types/feed";

import { CategoryTile } from "./CategoryTile";
import { ProductMasonry } from "./ProductMasonry";
import { TagTile } from "./TagTile";
const PAGE_SIZE = 100;

export function ShopClient() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "";
  const initialTag = (searchParams.get("tag") ?? "").replace(/^#/, "").trim();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [products, setProducts] = useState<FeedProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedTag, setSelectedTag] = useState(initialTag);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingMoreRef = useRef(false);
  const skipRef = useRef(0);

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setSelectedTag(initialTag);
  }, [initialCategory, initialTag]);

  useEffect(() => {
    Promise.all([getCategories(), getTags()])
      .then(([cats, tagList]) => {
        setCategories(cats);
        setTags(tagList);
      })
      .catch(() => setError("ショップ情報を読み込めませんでした"));
  }, []);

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
    void loadInitial();
  }, [loadInitial]);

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
  const { resultRef, headingRef, highlighted } = useSearchResultFeedback(
    filterKey,
    !loading
  );

  const handleCategorySelect = (name: string) => {
    dismissKeyboard();
    setSelectedTag("");
    setSelectedCategory((prev) => (prev === name ? "" : name));
  };

  const handleTagSelect = (slug: string) => {
    dismissKeyboard();
    setSelectedCategory("");
    setSelectedTag((prev) => (prev === slug ? "" : slug));
  };

  const handleClearFilter = () => {
    dismissKeyboard();
    setSelectedCategory("");
    setSelectedTag("");
  };

  return (
    <PurchaseProvider>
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
              {!loading && total > 0 && (
                <p className="mt-1 text-xs tabular-nums text-zinc-500">
                  {formatProductListCount(products.length, total)}
                  {loadingMore ? " · 読み込み中" : ""}
                </p>
              )}
            </div>
            {filterLabel && (
              <button
                type="button"
                onClick={handleClearFilter}
                className="shrink-0 text-xs leading-relaxed text-zinc-500 underline hover:text-[#E8D5A3]"
              >
                絞り込み解除
              </button>
            )}
          </div>
          {filterLabel && (
            <p className="mb-5 text-sm leading-relaxed text-zinc-400">
              表示中:{" "}
              <span className="font-medium text-[#E8D5A3]">{filterLabel}</span>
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
              <p className="glass-panel rounded-xl p-5 text-sm leading-relaxed text-rose-300">
                {error}
              </p>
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
                total={total}
                hasMore={hasMore}
                onLoadMore={hasMore ? loadMore : undefined}
                loadingMore={loadingMore}
              />
            )}
          </div>
        </section>
      </PageShell>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
