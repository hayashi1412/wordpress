"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { CART_UPDATED_EVENT, getCart, removeCartItem, updateCartItem } from "@/lib/cart";
import { formatShippingFeeLabel } from "@/lib/shipping-fee";
import { redirectToStripeCheckout } from "@/lib/checkout";
import type { Cart } from "@/types/cart";

export default function CartPage() {
  const pathname = usePathname();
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
  }, [load, pathname]);

  useEffect(() => {
    const onCartUpdated = () => load();

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    window.addEventListener("focus", onCartUpdated);
    document.addEventListener("visibilitychange", onCartUpdated);

    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
      window.removeEventListener("focus", onCartUpdated);
      document.removeEventListener("visibilitychange", onCartUpdated);
    };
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

  const stickyFooter =
    cart && cart.items.length > 0 ? (
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-widest text-zinc-500 uppercase">合計</p>
            <p className="text-xl font-semibold text-[#C9A962]">
              ¥{cart.total_amount.toLocaleString()}
            </p>
          </div>
          <p className="text-xs text-zinc-500">{cart.item_count} 点</p>
        </div>
        <button
          type="button"
          disabled={checkoutLoading}
          onClick={goToCheckout}
          className="flex w-full items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-3.5 text-sm font-bold text-[#A88632] transition hover:bg-[#C9A962]/40 active:scale-[0.98] disabled:opacity-50"
        >
          {checkoutLoading ? "Stripeへ移動中…" : "レジに進む（Stripe）"}
        </button>
      </div>
    ) : undefined;

  return (
    <PageShell
      title="Bag"
      subtitle="カート"
      variant="tab"
      stickyFooter={stickyFooter}
    >
      {error && (
        <p className="glass-panel mb-5 rounded-xl p-5 text-sm leading-relaxed text-rose-300/90">{error}</p>
      )}

      {cart && cart.items.length === 0 && (
        <div className="text-center py-8">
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
        <ul className="space-y-5 pb-2">
          {cart.items.map((item) => (
            <li
              key={item.id}
              className="glass-panel flex gap-4 rounded-2xl p-5"
            >
              {item.product.thumbnail_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.product.thumbnail_url}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-xl bg-zinc-50 object-contain p-1 ring-1 ring-zinc-200"
                />
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="line-clamp-2 text-sm font-semibold leading-relaxed text-zinc-900">
                  {item.product.title}
                </p>
                <p className="mt-1 text-sm text-[#C9A962]">
                  ¥{item.product.price.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatShippingFeeLabel(item.product.shipping_fee)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id || item.quantity <= 1}
                    onClick={() => changeQty(item.id, item.quantity - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 disabled:opacity-40"
                    aria-label="減らす"
                  >
                    −
                  </button>
                  <span className="min-w-[1.5rem] text-center text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => changeQty(item.id, item.quantity + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 disabled:opacity-40"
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
      )}
    </PageShell>
  );
}
