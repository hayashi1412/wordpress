import { VideoFeed } from "@/components/feed/VideoFeed";
import { TopHeader } from "@/components/layout/TopHeader";
import { getFeedProducts } from "@/lib/products";

export default async function HomePage() {
  let products: Awaited<ReturnType<typeof getFeedProducts>>["items"] = [];
  let error: string | null = null;

  try {
    const data = await getFeedProducts({ limit: 50 });
    products = data.items;
  } catch {
    error = "コレクションを読み込めませんでした。API（:3001）の起動をご確認ください。";
  }

  return (
    <main className="relative h-[100dvh] overflow-hidden">
      <TopHeader />
      {error ? (
        <div className="flex h-full items-center justify-center px-6 pb-24 text-center">
          <div className="glass-panel rounded-2xl p-6">
            <p className="text-sm leading-relaxed text-zinc-300">{error}</p>
          </div>
        </div>
      ) : (
        <VideoFeed products={products} />
      )}
    </main>
  );
}
