"use client";

import { useRouter } from "next/navigation";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import type { FeedProduct } from "@/types/feed";

type ShopFeedTab = "posts" | "content" | "likes" | "saved";

interface ShopProfileFeedProps {
  tab: ShopFeedTab;
  onTabChange: (tab: ShopFeedTab) => void;
  products: FeedProduct[];
  shopId: number;
  loadingMore?: boolean;
}

interface ShopProfileGridProps {
  products: FeedProduct[];
  shopId: number;
  loadingMore?: boolean;
}

function ProfileGridCell({
  product,
  shopId,
}: {
  product: FeedProduct;
  shopId: number;
}) {
  const router = useRouter();
  const image = product.image_url ?? product.image_urls?.[0] ?? null;
  const backHref = `/shop/${shopId}`;

  return (
    <li className="profile-grid__cell">
      <button
        type="button"
        onClick={() =>
          router.push(
            `/product/${product.id}?back=${encodeURIComponent(backHref)}`
          )
        }
        className="block h-full w-full"
        aria-label={product.name}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={product.name} loading="lazy" decoding="async" />
        ) : (
          <div className="flex h-full items-center justify-center bg-zinc-100 p-2 text-center text-[10px] leading-snug text-zinc-500">
            {product.name}
          </div>
        )}
      </button>
      <div className="absolute right-1.5 bottom-1.5 z-[2]">
        <ProductInteractionControls
          productId={product.id}
          productName={product.name}
          variant="overlay"
          skipStatsFetch
        />
      </div>
    </li>
  );
}

export function ShopProfileGrid({ products, shopId, loadingMore }: ShopProfileGridProps) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
        <p className="text-sm text-zinc-400">まだ出品がありません</p>
      </div>
    );
  }

  return (
    <>
      <ul className="profile-grid">
        {products.map((product) => (
          <ProfileGridCell key={product.id} product={product} shopId={shopId} />
        ))}
      </ul>
      {loadingMore && (
        <p className="py-4 text-center text-sm text-zinc-500">読み込み中…</p>
      )}
    </>
  );
}

function ShopFeedEmpty({ tab }: { tab: ShopFeedTab }) {
  const messages: Record<Exclude<ShopFeedTab, "posts">, string> = {
    content: "まだ投稿がありません",
    likes: "いいねした商品はありません",
    saved: "カートに追加した商品はありません",
  };

  if (tab === "posts") return null;

  return (
    <div className="flex flex-col items-center px-[var(--space-page-x)] py-14 text-center">
      <p className="text-sm text-zinc-400">{messages[tab]}</p>
    </div>
  );
}

const SHOP_TABS = [
  { id: "posts" as const, label: "出品" },
  { id: "content" as const, label: "投稿" },
  { id: "likes" as const, label: "いいね" },
  { id: "saved" as const, label: "カート" },
] as const;

export function ShopProfileFeed({
  tab,
  onTabChange,
  products,
  shopId,
  loadingMore,
}: ShopProfileFeedProps) {
  return (
    <section className="profile-feed">
      <div className="profile-tabs" role="tablist" aria-label="ショップタブ">
        {SHOP_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => onTabChange(item.id)}
            className={`profile-tab ${tab === item.id ? "profile-tab--active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        <ShopProfileGrid products={products} shopId={shopId} loadingMore={loadingMore} />
      ) : (
        <ShopFeedEmpty tab={tab} />
      )}
    </section>
  );
}

export type { ShopFeedTab };
