"use client";

import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

function SuccessContent() {
  return (
    <PageShell title="お支払い完了" subtitle="ご購入ありがとうございます" backHref="/">
      <div className="glass-panel rounded-2xl p-5 text-center">
        <p className="text-lg font-semibold text-[#E8D5A3]">決済が完了しました</p>
      </div>
      <Link
        href="/"
        className="mt-6 flex w-full items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-4 text-base font-bold text-[#E8D5A3]"
      >
        フィードに戻る
      </Link>
    </PageShell>
  );
}

export default function CheckoutSuccessPage() {
  return <SuccessContent />;
}
