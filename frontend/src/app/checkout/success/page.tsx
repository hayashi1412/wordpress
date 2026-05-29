"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PageShell } from "@/components/layout/PageShell";

function SuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  return (
    <PageShell title="お支払い完了" subtitle="ご購入ありがとうございます" backHref="/">
      <div className="glass-panel space-y-3 rounded-2xl p-5 text-center">
        <p className="text-lg font-semibold text-[#E8D5A3]">決済が完了しました</p>
        <p className="text-sm text-zinc-400">
          ご注文は WooCommerce に登録されます。確認メールをお送りする場合があります。
        </p>
        {sessionId && (
          <p className="break-all text-xs text-zinc-500">Session: {sessionId}</p>
        )}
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
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-500">
          読み込み中…
        </main>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
