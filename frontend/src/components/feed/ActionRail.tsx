"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import { ShopLogo } from "@/components/shop/ShopLogo";
import { addToCart } from "@/lib/cart";
import {
  fetchShopCached,
  getCachedShopLogo,
  primeShopFromProduct,
} from "@/lib/shop-cache";
import type { FeedProduct } from "@/types/feed";

interface ActionRailProps {
  product: FeedProduct;
  isActive?: boolean;
}

function ShopRailAvatar({ product, isActive }: { product: FeedProduct; isActive: boolean }) {
  const shopId = product.shop_id ?? 1;
  const shopName = product.shop_name?.trim() || `Shop #${shopId}`;

  primeShopFromProduct(shopId, product.shop_name, product.shop_logo_url);

  const initialLogo = product.shop_logo_url ?? getCachedShopLogo(shopId) ?? null;
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogo);

  useEffect(() => {
    const fromProduct = product.shop_logo_url?.trim();
    if (fromProduct) {
      setLogoUrl(fromProduct);
      return;
    }
    const cached = getCachedShopLogo(shopId);
    if (cached !== undefined) {
      setLogoUrl(cached);
      return;
    }
    if (!isActive) return;
    let alive = true;
    fetchShopCached(shopId)
      .then((shop) => {
        const url = shop.image_url?.trim() || null;
        if (alive) setLogoUrl(url);
      })
      .catch(() => {
        if (alive) setLogoUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [product.shop_logo_url, shopId, isActive]);

  return (
    <Link
      href={`/shop/${shopId}`}
      prefetch={false}
      className="pointer-events-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-full liquid-glass-accent p-0.5 transition-all duration-300 hover:scale-110 active:scale-95"
      aria-label={`${shopName}のショップを見る`}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="block h-full w-full overflow-hidden rounded-full bg-zinc-950/80">
        <ShopLogo
          imageUrl={logoUrl}
          className="h-full w-full"
          size="sm"
        />
      </span>
    </Link>
  );
}


function IconCart() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-zinc-100">
      <path d="M6 6h15l-1.5 9h-12z" />
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M6 6L5 3H2" />
    </svg>
  );
}

function ActionButton({
  label,
  onClick,
  href,
  children,
  showLabel = true,
}: {
  label: string;
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
  children: React.ReactNode;
  showLabel?: boolean;
}) {
  const className =
    "glass-button glass-button--feed pointer-events-auto flex h-11 w-11 flex-col items-center justify-center";

  const inner = (
    <>
      {children}
      {showLabel && (
        <span className="mt-1 text-[9px] font-semibold tracking-wide text-zinc-300">
          {label}
        </span>
      )}
    </>
  );



  if (href) {

    return (

      <Link href={href} className={className} aria-label={label}>

        {inner}

      </Link>

    );

  }



  return (

    <button

      type="button"

      className={className}

      aria-label={label}

      onClick={(e) => onClick?.(e)}

    >

      {inner}

    </button>

  );

}



export function ActionRail({ product, isActive = true }: ActionRailProps) {

  const [toast, setToast] = useState<string | null>(null);

  const [cartBusy, setCartBusy] = useState(false);



  const showToast = (text: string) => {

    setToast(text);

    window.setTimeout(() => setToast(null), 1500);

  };



  return (

    <div

      className={`feed-action-rail absolute right-3 z-30 flex flex-col items-center gap-3.5 transition-all duration-500 sm:right-4 ${

        isActive ? "opacity-100" : "pointer-events-none opacity-0"

      }`}

    >

      <ShopRailAvatar product={product} isActive={isActive} />

      <ProductInteractionControls
        productId={product.id}
        productName={product.name}
        variant="rail"
        showShareCount={false}
        enabled={isActive}
      />

      <ActionButton
        label="カート"
        showLabel={false}

        onClick={async (e) => {

          e.stopPropagation();

          if (cartBusy) return;

          setCartBusy(true);

          try {

            await addToCart(product, 1);

            showToast("追加しました");

          } catch (err) {

            showToast(err instanceof Error ? err.message : "Failed");

          } finally {

            setCartBusy(false);

          }

        }}

      >

        <IconCart />

      </ActionButton>



      {toast && (

        <p
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-28 left-1/2 z-[150] -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-zinc-900/90 px-4 py-2 text-xs font-medium text-white shadow-xl"
        >

          {toast}

        </p>

      )}

    </div>

  );

}


