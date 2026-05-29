"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PageShell } from "@/components/layout/PageShell";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const productId = searchParams.get("productId");
  const color = searchParams.get("color");
  const size = searchParams.get("size");

  return (
    <PageShell title="Checkout" subtitle="お支払い" backHref="/cart">
      <div className="glass-panel space-y-3 rounded-2xl p-5">
        {productId && (
          <p className="text-sm text-zinc-400">
            商品ID: <span className="text-zinc-100">{productId}</span>
          </p>
        )}
        {color && (
          <p className="text-sm text-zinc-400">
            カラー: <span className="text-[#C9A962]">{color}</span>
          </p>
        )}
        {size && (
          <p className="text-sm text-zinc-400">
            サイズ: <span className="text-[#C9A962]">{size}</span>
          </p>
        )}
        <p className="pt-2 text-xs leading-relaxed text-zinc-500">
          決済連携（Stripe 等）は今後実装予定です。カート内容は保存済みです。
        </p>
      </div>

      <Link
        href="/cart"
        className="mt-6 flex w-full items-center justify-center rounded-full border border-[#C9A962]/40 bg-[#C9A962]/10 py-3.5 text-sm font-semibold text-[#E8D5A3] transition hover:scale-[1.02] active:scale-95"
      >
        バッグを確認する
      </Link>

      <button
        type="button"
        onClick={() => router.back()}
        className="mt-3 w-full py-2 text-sm text-zinc-500 hover:text-zinc-300"
      >
        戻る
      </button>
    </PageShell>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-500">
          読み込み中…
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
