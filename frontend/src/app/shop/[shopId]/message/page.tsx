import { ShopMessageClient } from "@/components/shop/ShopMessageClient";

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
  const shopId = Number.parseInt(raw, 10);
  const buyerUserId =
    rawBuyer != null ? Number.parseInt(rawBuyer, 10) : undefined;

  if (!Number.isFinite(shopId) || shopId < 1) {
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

  return <ShopMessageClient shopId={shopId} buyerUserId={buyer} />;
}
