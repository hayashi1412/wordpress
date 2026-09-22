import { ShopMessageClient } from "@/components/shop/ShopMessageClient";
import { resolveShopRoute } from "@/lib/shop-resolve";

interface ShopMessagePageProps {
  params: Promise<{ shopId: string }>;
  searchParams: Promise<{ buyer?: string }>;
}

export default async function ShopMessagePage({
  params,
  searchParams,
}: ShopMessagePageProps) {
  const { shopId: raw } = await params;
  const { buyer: rawBuyer } = await searchParams;
  const resolved = await resolveShopRoute(raw);
  const buyerUserId =
    rawBuyer != null ? Number.parseInt(rawBuyer, 10) : undefined;

  if (!resolved) {
    return (
      <main className="flex h-full items-center justify-center px-6 text-center text-sm text-zinc-400">
        ショップが見つかりません
      </main>
    );
  }

  const buyer =
    buyerUserId != null && Number.isFinite(buyerUserId) && buyerUserId > 0
      ? buyerUserId
      : undefined;

  return (
    <ShopMessageClient
      shopId={resolved.shopId}
      buyerUserId={buyer}
      userNicename={resolved.userNicename}
    />
  );
}
