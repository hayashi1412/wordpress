import { Suspense } from "react";
import { SearchClient } from "./SearchClient";
import { getFeedProducts } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";

export const revalidate = 300;

interface SearchPageProps {
  searchParams: Promise<{ q?: string; category?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = params.q ?? "";
  const category = params.category ?? "";

  let initialItems: FeedProduct[] = [];
  let ssrPrefetched = false;
  if (q || category) {
    ssrPrefetched = true;
    try {
      const data = await getFeedProducts({
        q: q || undefined,
        category: category || undefined,
        limit: 48,
      });
      initialItems = data.items;
    } catch {
      initialItems = [];
    }
  }

  return (
    <Suspense
      fallback={
        <main className="flex h-full items-center justify-center bg-white text-zinc-500">
          読み込み中…
        </main>
      }
    >
      <SearchClient
        initialItems={initialItems}
        ssrQuery={q}
        ssrCategory={category}
        ssrPrefetched={ssrPrefetched}
      />
    </Suspense>
  );
}
