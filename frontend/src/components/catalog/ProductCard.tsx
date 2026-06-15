"use client";



import Link from "next/link";

import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";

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

      className="glass-panel group relative block overflow-hidden rounded-2xl transition hover:border-[#C9A962]/30 hover:bg-zinc-900/90"

    >

      <div className="product-image-stage relative aspect-square">

        {image ? (

          // eslint-disable-next-line @next/next/no-img-element

          <img

            src={image}

            alt={product.name}

            className="max-h-full max-w-full object-contain p-2 transition group-hover:scale-[1.02]"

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

        <div

          className="absolute right-2 bottom-2"

          onClick={(e) => {

            e.preventDefault();

            e.stopPropagation();

          }}

        >

          <ProductInteractionControls

            productId={product.id}

            productName={product.name}

            variant="overlay"

            skipStatsFetch

          />

        </div>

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


