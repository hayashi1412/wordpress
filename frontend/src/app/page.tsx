import { VideoFeed } from "@/components/feed/VideoFeed";

import { TopHeader } from "@/components/layout/TopHeader";

import { getFeedProducts } from "@/lib/products";



export const dynamic = "force-dynamic";



const INITIAL_FEED_LIMIT = 30;



export default async function HomePage() {

  let products: Awaited<ReturnType<typeof getFeedProducts>>["items"] = [];

  let total = 0;

  let error: string | null = null;



  try {

    const data = await getFeedProducts({ limit: INITIAL_FEED_LIMIT, shuffle: true });

    products = data.items;

    total = data.total;

  } catch {

    error = "コレクションを読み込めませんでした。API（:3001）の起動をご確認ください。";

  }



  return (

    <main className="feed-home relative flex h-full min-h-0 flex-col overflow-hidden">

      <TopHeader />

      {error ? (

        <div className="flex flex-1 items-center justify-center px-6 pb-24 text-center">

          <div className="glass-panel rounded-2xl p-6">

            <p className="text-sm leading-relaxed text-zinc-300">{error}</p>

          </div>

        </div>

      ) : (

        <VideoFeed initialProducts={products} total={total} />

      )}

    </main>

  );

}

