"use client";

import { PurchaseSheet } from "@/components/purchase/PurchaseSheet";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { ProductSlide } from "./ProductSlide";
import type { FeedProduct } from "@/types/feed";

interface VideoFeedProps {
  products: FeedProduct[];
}

export function VideoFeed({ products }: VideoFeedProps) {
  if (products.length === 0) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="glass-panel rounded-2xl px-6 py-8">
          <p className="text-sm font-medium tracking-wide text-zinc-300">
            コレクションは準備中です
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            FastAPI（:3001）が起動しているかご確認ください
          </p>
        </div>
      </div>
    );
  }

  return (
    <PurchaseProvider>
      <div className="feed-scroll h-screen w-full snap-y snap-mandatory overflow-y-scroll overscroll-y-contain">
        {products.map((product) => (
          <ProductSlide key={product.id} product={product} />
        ))}
      </div>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
