import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export default function NotFound() {
  return (
    <PageShell title="404" subtitle="ページが見つかりません" backHref="/" variant="tab">
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-5xl font-bold tracking-wider text-[#C9A962]">404</p>
        <p className="mt-4 text-base font-semibold text-zinc-900">
          お探しのページが見つかりませんでした
        </p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500">
          URLが変更されたか、削除された可能性があります。
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full border border-[#C9A962]/55 bg-[#C9A962]/20 px-8 py-3 text-sm font-semibold text-[#8B6D21] transition hover:bg-[#C9A962]/30 active:scale-[0.98]"
        >
          ホームへ戻る
        </Link>
      </div>
    </PageShell>
  );
}
