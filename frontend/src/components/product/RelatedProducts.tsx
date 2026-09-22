"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { getRelatedProducts } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";

interface RelatedProductsProps {
  productId: number;
}

export function RelatedProducts({ productId }: RelatedProductsProps) {
  const [items, setItems] = useState<FeedProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void getRelatedProducts(productId, 12)
      .then((data) => {
        if (alive) setItems(data.items);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [productId]);

  if (!loading && items.length === 0) return null;

  const relatedBack = encodeURIComponent(`/product/${productId}`);

  return (
    <section className="mt-8 border-t border-zinc-200 pt-6">
      <h2 className="text-sm font-semibold tracking-wide text-zinc-900">
        類似・おすすめ商品
      </h2>
      <p className="mt-1 text-xs text-zinc-500">
        同じカテゴリやショップの商品をピックアップしています
      </p>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[3/4] animate-pulse rounded-2xl bg-zinc-100"
              aria-hidden
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {items.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              href={`/product/${item.id}?back=${relatedBack}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
