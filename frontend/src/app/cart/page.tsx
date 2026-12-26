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

  const shippingTotal = cart
    ? cart.items.reduce(
        (sum, item) =>
          sum +
          (item.product.shipping_fee && item.product.shipping_fee > 0
            ? item.product.shipping_fee
            : 0),
        0
      )
    : 0;
  const subtotalAmount = cart ? Math.max(0, cart.total_amount - shippingTotal) : 0;

  const stickyFooter =
    cart && cart.items.length > 0 ? (
      <div className="space-y-3">
        <div className="space-y-1 text-xs text-zinc-600">
          <div className="flex items-center justify-between">
            <span>小計（{cart.item_count} 点）</span>
            <span className="tabular-nums">¥{subtotalAmount.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>送料</span>
            <span className="tabular-nums">
              {shippingTotal > 0 ? `¥${shippingTotal.toLocaleString()}` : "無料"}
            </span>
          </div>
        </div>
        <div className="flex items-end justify-between gap-3 border-t border-zinc-200/70 pt-2">
          <div>
            <p className="text-[10px] tracking-widest text-zinc-500 uppercase">合計</p>
            <p className="text-xl font-semibold text-[#A88632]">
              ¥{cart.total_amount.toLocaleString()}
            </p>
          </div>
          <p className="text-[11px] text-zinc-500">税込・配送先は次画面で入力</p>
        </div>
        <button
          type="button"
          disabled={checkoutLoading}
          onClick={goToCheckout}
          className="flex w-full items-center justify-center rounded-full border border-[#C9A962]/50 bg-[#C9A962]/30 py-3.5 text-sm font-bold leading-none text-[#8B6D21] transition hover:bg-[#C9A962]/40 active:scale-[0.98] disabled:opacity-50"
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
        <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-relaxed text-rose-700">{error}</p>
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
              className="flex gap-4 rounded-2xl border border-zinc-200/80 bg-white/95 p-4 shadow-sm"
            >
              {item.product.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.product.thumbnail_url}
                  alt={item.product.title}
                  className="h-20 w-20 shrink-0 rounded-xl bg-zinc-50 object-contain p-1 ring-1 ring-zinc-200"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-[10px] text-zinc-500 ring-1 ring-zinc-200">
                  画像なし
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-zinc-900">
                  {item.product.title}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <p className="text-sm font-semibold text-[#A88632]">
                    ¥{item.product.price.toLocaleString()}
                  </p>
                  {item.quantity > 1 && (
                    <p className="text-[11px] text-zinc-500">
                      小計 ¥{(item.product.price * item.quantity).toLocaleString()}
                    </p>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatShippingFeeLabel(item.product.shipping_fee)}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id || item.quantity <= 1}
                    onClick={() => changeQty(item.id, item.quantity - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40"
                    aria-label="減らす"
                  >
                    −
                  </button>
                  <span className="min-w-[1.5rem] text-center text-sm font-medium text-zinc-900">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => changeQty(item.id, item.quantity + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40"
                    aria-label="増やす"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => remove(item.id)}
                    className="ml-auto text-xs font-medium text-zinc-500 hover:text-rose-600"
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
