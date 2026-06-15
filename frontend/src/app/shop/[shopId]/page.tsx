import { Suspense } from "react";
import { ShopDetailClient } from "@/components/shop/ShopDetailClient";

interface ShopPageProps {
  params: Promise<{ shopId: string }>;
}

export default async function ShopPage({ params }: ShopPageProps) {
  const { shopId: raw } = await params;
  const shopId = Number.parseInt(raw, 10);

  if (!Number.isFinite(shopId) || shopId < 1) {
    return (
      <main className="flex h-full items-center justify-center px-6 text-center text-sm text-zinc-400">
        ショップが見つかりません
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <main className="flex h-full items-center justify-center text-sm text-zinc-400">
          読み込み中…
        </main>
      }
    >
      <ShopDetailClient shopId={shopId} />
    </Suspense>
  );
}
