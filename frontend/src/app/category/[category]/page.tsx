import { Suspense } from "react";
import { ContentExploreClient } from "@/components/explore/ContentExploreClient";
import { fetchPostsByTag } from "@/lib/posts";
import { getFeedProducts } from "@/lib/products";

export const revalidate = 300;

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category } = await params;
  const decoded = decodeURIComponent(category);

  let initialProducts: Awaited<ReturnType<typeof getFeedProducts>>["items"] = [];
  try {
    const data = await getFeedProducts({
      category: decoded,
      limit: 48,
      sort: "recommended",
    });
    initialProducts = data.items;
  } catch {
    initialProducts = [];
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
        <ContentExploreClient kind="category" value={decoded} initialProducts={initialProducts} initialPrefetched />
      </Suspense>
    </main>
  );
}
