import Link from "next/link";
import type { FeedProduct } from "@/types/feed";

interface ProductCardProps {
  product: FeedProduct;
  href?: string;
}

export function ProductCard({ product, href }: ProductCardProps) {
  const image = product.image_url ?? product.video_url;
  const link = href ?? `/?product=${product.id}`;

  return (
    <Link
      href={link}
      prefetch={false}
      className="glass-panel group block overflow-hidden rounded-2xl transition hover:border-[#C9A962]/30 hover:bg-zinc-900/90"
    >
      <div className="relative aspect-square bg-zinc-900">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-zinc-600">
            No image
          </div>
        )}
        {!product.in_stock && (
          <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-rose-300">
            在庫切れ
          </span>
        )}
      </div>
      <div className="p-3">
        {product.category && (
          <p className="text-[10px] font-medium text-[#C9A962]">{product.category}</p>
        )}
        <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-zinc-100">
          {product.name}
        </p>
        <p className="mt-1 text-sm font-semibold text-[#C9A962]">
          ¥{product.price.toLocaleString()}
        </p>
      </div>
    </Link>
  );
}
