"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { getCategories } from "@/lib/products";
import type { CategoryItem } from "@/types/feed";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => setError("カテゴリーを読み込めませんでした。API（:3001）をご確認ください。"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageShell title="Shop" subtitle="カテゴリー" showFooter>
      <p className="mb-5 text-sm leading-relaxed text-zinc-300">
        カテゴリーを選ぶと商品一覧に絞り込みます。
      </p>

      {loading && <p className="text-center text-sm text-zinc-400">読み込み中…</p>}
      {error && (
        <p className="glass-panel rounded-xl p-4 text-sm text-rose-300">{error}</p>
      )}

      <ul className="space-y-3">
        {categories.map((cat) => (
          <li key={cat.slug}>
            <Link
              href={`/search?category=${encodeURIComponent(cat.name)}`}
              prefetch={false}
              className="glass-panel flex items-center justify-between rounded-2xl px-5 py-4 transition hover:border-[#C9A962]/30 hover:bg-zinc-900/90"
            >
              <span className="text-base font-semibold text-zinc-50">{cat.name}</span>
              <span className="rounded-full bg-[#C9A962]/15 px-2.5 py-0.5 text-xs font-medium text-[#E8D5A3]">
                {cat.count} 件
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/search"
        prefetch={false}
        className="mt-8 flex w-full items-center justify-center rounded-full border border-[#C9A962]/40 bg-[#C9A962]/15 py-3.5 text-sm font-semibold text-[#E8D5A3] transition hover:bg-[#C9A962]/25"
      >
        すべての商品を見る
      </Link>
    </PageShell>
  );
}
