"use client";

import { useRouter } from "next/navigation";

import { MediaMasonry } from "@/components/shop/MediaMasonry";
import type { FeedProduct } from "@/types/feed";

interface ProductMasonryProps {
  products: FeedProduct[];
  backHref?: string;
  total?: number;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

export function ProductMasonry({
  products,
  backHref = "/categories",
  hasMore,
  onLoadMore,
  loadingMore,
}: ProductMasonryProps) {
  const router = useRouter();

  if (products.length === 0) return null;

  const items = products.map((product) => ({
    id: product.id,
    imageUrl: product.image_url ?? product.video_url ?? null,
    label: product.name,
  }));

  return (
    <MediaMasonry
      items={items}
      onItemClick={(id) =>
        router.push(`/product/${id}?back=${encodeURIComponent(backHref)}`)
      }
      hasMore={hasMore}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
    />
  );
}
