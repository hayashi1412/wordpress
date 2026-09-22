import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export default function CreatePage() {
  return (
    <PageShell title="Create" subtitle="新規作成" backHref="/">
      <div className="space-y-4">
        <Link
          href="/sell"
          className="glass-panel flex items-center gap-4 rounded-2xl p-5 transition hover:shadow-[0_12px_40px_rgba(24,24,27,0.08)]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#C9A962]/15 text-xl text-[#A88632]">
            ❖
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-zinc-900">出品</span>
            <span className="mt-0.5 block text-sm text-zinc-500">
              商品を登録して販売する
            </span>
          </span>
          <span className="text-zinc-500" aria-hidden>
            →
          </span>
        </Link>

        <Link
          href="/post/new"
          className="glass-panel flex items-center gap-4 rounded-2xl p-5 transition hover:shadow-[0_12px_40px_rgba(24,24,27,0.08)]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#C9A962]/15 text-xl text-[#A88632]">
            ★
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-zinc-900">投稿</span>
            <span className="mt-0.5 block text-sm text-zinc-500">
              写真・動画とキャプションを共有する
            </span>
          </span>
          <span className="text-zinc-500" aria-hidden>
            →
          </span>
        </Link>
      </div>
    </PageShell>
  );
}
