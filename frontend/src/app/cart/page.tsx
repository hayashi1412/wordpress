"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { getCart, removeCartItem, updateCartItem } from "@/lib/cart";
import { redirectToStripeCheckout } from "@/lib/checkout";
import type { Cart } from "@/types/cart";

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const load = useCallback(() => {
    getCart()
      .then(setCart)
      .catch(() => setError("バッグを読み込めませんでした"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changeQty = async (itemId: number, quantity: number) => {
    if (quantity < 1) return;
    setBusyId(itemId);
    try {
      await updateCartItem(itemId, quantity);
      load();
    } catch {
      setError("数量の更新に失敗しました");
    } finally {
      setBusyId(null);
    }
  };

  const goToCheckout = async () => {
    if (!cart || cart.items.length === 0) return;
    if (cart.items.length > 1) {
      setError("現在は1商品ずつの決済のみ対応しています。先頭の商品で決済します。");
    }
    const first = cart.items[0];
    setCheckoutLoading(true);
    setError(null);
    try {
      await redirectToStripeCheckout(first.product_id, first.quantity);
    } catch (err) {
      setError(err instanceof Error ? err.message : "レジに進めませんでした");
      setCheckoutLoading(false);
    }
  };

  const remove = async (itemId: number) => {
    setBusyId(itemId);
    try {
      await removeCartItem(itemId);
      load();
    } catch {
      setError("削除に失敗しました");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PageShell title="Bag" subtitle="ショッピングバッグ" showFooter>
      {error && (
        <p className="glass-panel mb-4 rounded-xl p-4 text-sm text-rose-300/90">{error}</p>
      )}

      {cart && cart.items.length === 0 && (
        <div className="text-center">
          <p className="text-sm text-zinc-500">バッグは空です</p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm text-[#C9A962] hover:underline"
          >
            フィードで商品を探す →
          </Link>
        </div>
      )}

      {cart && cart.items.length > 0 && (
        <>
          <ul className="space-y-3">
            {cart.items.map((item) => (
              <li
                key={item.id}
                className="glass-panel flex gap-3 rounded-2xl p-3"
              >
                {item.product.thumbnail_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.product.thumbnail_url}
                    alt=""
                    className="h-20 w-20 shrink-0 rounded-xl object-cover ring-1 ring-white/10"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="line-clamp-2 text-sm font-semibold text-zinc-100">
                    {item.product.title}
                  </p>
                  <p className="mt-1 text-sm text-[#C9A962]">
                    ¥{item.product.price.toLocaleString()}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id || item.quantity <= 1}
                      onClick={() => changeQty(item.id, item.quantity - 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-zinc-300 disabled:opacity-40"
                      aria-label="減らす"
                    >
                      −
                    </button>
                    <span className="min-w-[1.5rem] text-center text-sm">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => changeQty(item.id, item.quantity + 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-zinc-300 disabled:opacity-40"
                      aria-label="増やす"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => remove(item.id)}
                      className="ml-auto text-xs text-zinc-500 hover:text-rose-400"
                    >
                      削除
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="glass-panel mt-6 rounded-2xl p-4">
            <p className="text-xs tracking-widest text-zinc-500 uppercase">合計</p>
            <p className="mt-1 text-2xl font-semibold text-[#C9A962]">
              ¥{cart.total_amount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-zinc-500">{cart.item_count} 点</p>
          </div>

          <button
            type="button"
            disabled={checkoutLoading}
            onClick={goToCheckout}
            className="mt-4 flex w-full items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-4 text-base font-bold text-[#E8D5A3] transition hover:bg-[#C9A962]/40 active:scale-[0.98] disabled:opacity-50"
          >
            {checkoutLoading ? "Stripeへ移動中…" : "レジに進む（Stripe）"}
          </button>
        </>
      )}
    </PageShell>
  );
}
