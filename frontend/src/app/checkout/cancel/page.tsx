"use client";

import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export default function CheckoutCancelPage() {
  return (
    <PageShell title="決済キャンセル" subtitle="お支払いは完了していません" backHref="/cart">
      <div className="glass-panel rounded-2xl p-5 text-center text-sm text-zinc-400">
        決済がキャンセルされました。カートの内容は保持されています。
      </div>
      <Link
        href="/cart"
        className="mt-6 flex w-full items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-4 text-base font-bold text-[#A88632]"
      >
        バッグに戻る
      </Link>
    </PageShell>
  );
}
