import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { getProduct } from "@/lib/products";

export const revalidate = 300;

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isFinite(productId) || productId < 1) {
    notFound();
  }

  let product: Awaited<ReturnType<typeof getProduct>>;
  try {
    product = await getProduct(productId);
  } catch {
    notFound();
  }

  return (
    <main className="flex h-full min-h-0 flex-col">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">
            読み込み中…
          </div>
        }
      >
        <ProductDetailClient initialProduct={product} />
      </Suspense>
    </main>
  );
}
