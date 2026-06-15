"use client";

import Link from "next/link";
import { usePurchase } from "@/contexts/PurchaseContext";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import type { FeedProduct } from "@/types/feed";

export type ProfileFeedTab = "posts" | "likes" | "saved";

interface FeedItem {
  id: number;
  imageUrl: string | null;
  title: string;
  href?: string;
}

interface ProfileFeedProps {
  tab: ProfileFeedTab;
  onTabChange: (tab: ProfileFeedTab) => void;
  savedItems: FeedItem[];
  likedProducts: FeedProduct[];
  listingProducts: FeedProduct[];
  listingsLoading?: boolean;
  listingsError?: string | null;
}

function ProductGrid({
  products,
  onOpen,
}: {
  products: FeedProduct[];
  onOpen: (product: FeedProduct) => void;
}) {
  return (
    <ul className="grid grid-cols-3 gap-px bg-white/[0.06]">
      {products.map((product) => {
        const image = product.image_url ?? product.image_urls?.[0] ?? null;
        return (
          <li key={product.id} className="relative aspect-square bg-zinc-950">
            <button
              type="button"
              onClick={() => onOpen(product)}
              className="block h-full w-full"
            >
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-zinc-600">
                  {product.name}
                </div>
              )}
            </button>
            <div className="absolute right-1 bottom-1 scale-90">
                    <ProductInteractionControls
                      productId={product.id}
                      productName={product.name}
                      variant="overlay"
                      skipStatsFetch
                    />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileFeed({
  tab,
  onTabChange,
  savedItems,
  likedProducts,
  listingProducts,
  listingsLoading = false,
  listingsError = null,
}: ProfileFeedProps) {
  const { openPurchase } = usePurchase();

  return (
    <section className="profile-feed">
      <div className="flex border-b border-white/10 bg-zinc-950/80">
        {(
          [
            { id: "posts" as const, label: "出品" },
            { id: "likes" as const, label: "いいね" },
            { id: "saved" as const, label: "カート" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={`relative flex-1 py-3 text-xs font-semibold tracking-wide transition ${
              tab === t.id ? "text-[#E8D5A3]" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {t.label}
            {tab === t.id && (
              <span className="absolute inset-x-4 bottom-0 h-px bg-[#C9A962]" aria-hidden />
            )}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        listingsLoading ? (
          <p className="px-8 py-12 text-center text-sm text-zinc-500">出品を読み込み中…</p>
        ) : listingsError ? (
          <div className="px-8 py-12 text-center">
            <p className="text-sm text-rose-300">{listingsError}</p>
          </div>
        ) : listingProducts.length === 0 ? (
          <FeedEmpty tab="posts" />
        ) : (
          <ProductGrid products={listingProducts} onOpen={openPurchase} />
        )
      ) : tab === "likes" ? (
        likedProducts.length === 0 ? (
          <FeedEmpty tab="likes" />
        ) : (
          <ProductGrid products={likedProducts} onOpen={openPurchase} />
        )
      ) : savedItems.length === 0 ? (
        <FeedEmpty tab="saved" />
      ) : (
        <ul className="grid grid-cols-3 gap-px bg-white/[0.06]">
          {savedItems.map((item) => (
            <li key={item.id} className="aspect-square bg-zinc-950">
              <Link href={item.href ?? "/cart"} className="block h-full w-full">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-zinc-600">
                    {item.title}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FeedEmpty({ tab }: { tab: ProfileFeedTab }) {
  if (tab === "posts") {
    return (
      <div className="flex flex-col items-center px-8 py-12 text-center">
        <Link
          href="/sell"
          className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#C9A962]/40 bg-[#C9A962]/5 text-2xl text-[#C9A962]"
          aria-label="最初の出品"
        >
          ＋
        </Link>
        <p className="text-sm text-zinc-400">最初の商品を出品しよう</p>
      </div>
    );
  }

  if (tab === "likes") {
    return (
      <div className="flex flex-col items-center px-8 py-12 text-center">
        <p className="text-sm text-zinc-400">いいねした商品がここに並びます</p>
        <Link href="/" className="mt-3 text-sm font-medium text-[#C9A962] hover:underline">
          フィードを見る
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center px-8 py-12 text-center">
      <p className="text-sm text-zinc-400">カートに追加した商品がここに並びます</p>
      <Link href="/categories" className="mt-3 text-sm font-medium text-[#C9A962] hover:underline">
        ショッピングへ
      </Link>
    </div>
  );
}
