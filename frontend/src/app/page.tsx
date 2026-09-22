import { HomeFeedClient } from "@/components/feed/HomeFeedClient";

import { TopHeader } from "@/components/layout/TopHeader";

import { getFeedProducts } from "@/lib/products";



export const revalidate = 300;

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

    <main className="feed-home relative h-full min-h-0 overflow-hidden bg-black">

      {error ? (

        <div className="absolute inset-0 z-10 flex items-center justify-center px-6 pb-24 text-center">

          <div className="glass-panel rounded-2xl p-6">

            <p className="text-sm leading-relaxed text-zinc-500">{error}</p>

          </div>

        </div>

      ) : (

        <HomeFeedClient initialProducts={products} total={total} />

      )}

      <TopHeader />

    </main>

  );

}

