import { Suspense } from "react";
import { ShopClient } from "@/components/shop/ShopClient";
import { getCategories, getFeedProducts, getTags } from "@/lib/products";

export const revalidate = 300;

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tag?: string }>;
}) {
  const params = await searchParams;
  const initialCategory = params.category ?? "";
  const initialTag = (params.tag ?? "").replace(/^#/, "").trim();

  const [categories, tags, products] = await Promise.all([
    getCategories(),
    getTags(),
    getFeedProducts({
      limit: 40,
      skip: 0,
      sort: "recommended",
      category: initialCategory || undefined,
      tag: initialTag || undefined,
    }),
  ]);

  return (
    <main className="flex h-full min-h-0 flex-col">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">
            読み込み中…
          </div>
        }
      >
        <ShopClient
          initialCategories={categories}
          initialTags={tags}
          initialProducts={products.items}
          initialTotal={products.total}
          ssrCategory={initialCategory}
          ssrTag={initialTag}
        />
      </Suspense>
    </main>
  );
}
