import { Suspense } from "react";
import { ContentExploreClient } from "@/components/explore/ContentExploreClient";
import { fetchPostsByTag } from "@/lib/posts";
import { getFeedProducts } from "@/lib/products";

export const revalidate = 300;

interface TagPageProps {
  params: Promise<{ tag: string }>;
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);

  let initialProducts: Awaited<ReturnType<typeof getFeedProducts>>["items"] = [];
  let initialPosts: Awaited<ReturnType<typeof fetchPostsByTag>>["items"] = [];

  try {
    const [productData, postData] = await Promise.all([
      getFeedProducts({
        tag: decoded,
        limit: 48,
        sort: "recommended",
      }),
      fetchPostsByTag(decoded, { limit: 60 }),
    ]);
    initialProducts = productData.items;
    initialPosts = postData.items;
  } catch {
    initialProducts = [];
    initialPosts = [];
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
        <ContentExploreClient
          kind="tag"
          value={decoded}
          initialProducts={initialProducts}
          initialPosts={initialPosts}
          initialPrefetched
        />
      </Suspense>
    </main>
  );
}
