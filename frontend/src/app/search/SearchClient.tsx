"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { PageShell } from "@/components/layout/PageShell";
import { getFeedProducts } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";

export function SearchClient() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const [items, setItems] = useState<FeedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    params.set("limit", "48");

    setLoading(true);
    setError(null);
    fetch(`/api/products?${params}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("fetch failed");
        return res.json() as Promise<Awaited<ReturnType<typeof getFeedProducts>>>;
      })
      .then((data) => setItems(data.items))
      .catch(() => setError("商品を読み込めませんでした"))
      .finally(() => setLoading(false));
  }, [q, category]);

  const title = category || "Search";
  const subtitle = category ? "カテゴリー商品" : "商品検索";

  return (
    <PageShell title={title} subtitle={subtitle} backHref="/categories">
      <form action="/search" method="get" className="mb-5 flex gap-2">
        {category && <input type="hidden" name="category" value={category} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="商品名で検索…"
          className="glass-panel flex-1 rounded-full px-4 py-3.5 text-sm text-zinc-50 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full border border-[#C9A962]/50 bg-[#C9A962]/25 px-5 py-3.5 text-sm font-semibold text-[#E8D5A3]"
        >
          検索
        </button>
      </form>

      {category && (
        <p className="mb-4 text-sm text-zinc-400">
          カテゴリー: <span className="font-medium text-[#E8D5A3]">{category}</span>
        </p>
      )}

      {loading && <p className="py-8 text-center text-sm text-zinc-400">読み込み中…</p>}
      {error && (
        <p className="glass-panel rounded-xl p-4 text-sm text-rose-300">{error}</p>
      )}

      {!loading && !error && items.length === 0 && (
        <p className="py-8 text-center text-sm text-zinc-400">該当する商品がありません</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </PageShell>
  );
}
