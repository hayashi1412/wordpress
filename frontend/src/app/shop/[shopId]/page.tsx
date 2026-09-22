import { Suspense } from "react";

import { ShopDetailClient } from "@/components/shop/ShopDetailClient";
import { getFeedProducts, getShop } from "@/lib/products";
import { resolveShopRoute } from "@/lib/shop-resolve";
import type { FeedProduct, ShopItem } from "@/types/feed";

export const revalidate = 300;

interface ShopPageProps {
  params: Promise<{ shopId: string }>;
}

export default async function ShopPage({ params }: ShopPageProps) {
  const { shopId: raw } = await params;
  const resolved = await resolveShopRoute(raw);

  if (!resolved) {
    return (
      <main className="flex h-full items-center justify-center px-6 text-center text-sm text-zinc-400">
        ショップが見つかりません
      </main>
    );
  }

  let initialShop: ShopItem | null = null;
  let initialProducts: FeedProduct[] = [];
  let initialTotal = 0;

  try {
    const [shopData, productData] = await Promise.all([
      getShop(resolved.shopId),
      getFeedProducts({
        shop_id: resolved.shopId,
        limit: 100,
        skip: 0,
        sort: "recommended",
      }),
    ]);
    const logoFromProducts = productData.items
      .map((p) => p.shop_logo_url?.trim())
      .find(Boolean);
    initialShop = {
      ...shopData,
      image_url: shopData.image_url?.trim() || logoFromProducts || shopData.image_url,
    };
    initialProducts = productData.items;
    initialTotal = productData.total;
  } catch {
    initialShop = null;
  }

  return (
    <Suspense
      fallback={
        <main className="flex h-full items-center justify-center text-sm text-zinc-400">
          読み込み中…
        </main>
      }
    >
      <ShopDetailClient
        shopId={resolved.shopId}
        userNicename={resolved.userNicename}
        initialShop={initialShop}
        initialProducts={initialProducts}
        initialTotal={initialTotal}
      />
    </Suspense>
  );
}
