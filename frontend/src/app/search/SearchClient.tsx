"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { PageShell } from "@/components/layout/PageShell";
import { dismissKeyboard, useSearchResultFeedback } from "@/hooks/useSearchResultFeedback";
import { formatProductListCount } from "@/lib/format";
import { getFeedProducts } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";

interface SearchClientProps {
  initialItems?: FeedProduct[];
  ssrQuery?: string;
  ssrCategory?: string;
  ssrPrefetched?: boolean;
}

export function SearchClient({
  initialItems = [],
  ssrQuery = "",
  ssrCategory = "",
  ssrPrefetched = false,
}: SearchClientProps) {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const [items, setItems] = useState<FeedProduct[]>(initialItems);
  const [loading, setLoading] = useState(!ssrPrefetched && Boolean(q || category));
  const [error, setError] = useState<string | null>(null);
  const ssrConsumedRef = useRef(
    ssrPrefetched && q === ssrQuery && category === ssrCategory
  );

  const searchKey = `${q}|${category}`;
  const { resultRef, headingRef, highlighted } = useSearchResultFeedback(
    searchKey,
    !loading
  );

  useEffect(() => {
    if (!q && !category) {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }

    if (ssrConsumedRef.current) {
      ssrConsumedRef.current = false;
      return;
    }

    setLoading(true);
    setError(null);
    void getFeedProducts({
      q: q || undefined,
      category: category || undefined,
      limit: 48,
    })
      .then((data) => setItems(data.items))
      .catch(() => setError("商品を読み込めませんでした"))
      .finally(() => setLoading(false));
  }, [q, category]);

  const title = category || "Search";
  const subtitle = category ? "カテゴリー商品" : "商品検索";
  const returnTo = (() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    const qs = params.toString();
    return `/search${qs ? `?${qs}` : ""}`;
  })();
  const resultsLabel =
    q || category
      ? `検索結果${items.length > 0 ? `（${formatProductListCount(items.length, items.length)}）` : ""}`
      : "商品一覧";

  return (
    <PageShell title={title} subtitle={subtitle} backHref="/categories" variant="tab">
      <form
        action="/search"
        method="get"
        className="mb-5 flex gap-2"
        onSubmit={() => dismissKeyboard()}
      >
        {category && <input type="hidden" name="category" value={category} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="商品名で検索…"
          enterKeyHint="search"
          className="glass-panel flex-1 rounded-full px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 px-5 py-3.5 text-sm font-semibold text-[#A88632]"
        >
          検索
        </button>
      </form>

      <section
        aria-live="polite"
        aria-atomic="true"
        className={`shop-results-section rounded-2xl ${highlighted ? "shop-results-flash" : ""}`}
      >
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mb-4 text-xs font-semibold tracking-[0.2em] text-[#C9A962] uppercase outline-none"
        >
          {resultsLabel}
        </h2>

        {category && (
          <p className="mb-4 text-sm text-zinc-400">
            カテゴリー: <span className="font-medium text-[#A88632]">{category}</span>
          </p>
        )}

        {q && (
          <p className="mb-4 text-sm text-zinc-400">
            キーワード: <span className="font-medium text-[#A88632]">{q}</span>
          </p>
        )}

        <div
          ref={resultRef}
          className="search-result-container search-result-list grid grid-cols-2 gap-3"
        >
          {loading && (
            <p className="col-span-2 py-8 text-center text-sm text-zinc-400">
              読み込み中…
            </p>
          )}

          {error && (
            <p className="col-span-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </p>
          )}

          {!loading && !error && !q && !category && (
            <p className="col-span-2 py-8 text-center text-sm text-zinc-500">
              キーワードを入力して商品を検索してください
            </p>
          )}

          {!loading && !error && (q || category) && items.length === 0 && (
            <p className="col-span-2 py-8 text-center text-sm text-zinc-500">
              該当する商品がありません
            </p>
          )}

          {!loading &&
            !error &&
            items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                href={`/product/${product.id}?back=${encodeURIComponent(returnTo)}`}
              />
            ))}
        </div>
      </section>
    </PageShell>
  );
}
