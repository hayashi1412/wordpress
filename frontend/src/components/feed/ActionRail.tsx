"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";
import { ShopLogo } from "@/components/shop/ShopLogo";
import { addToCart } from "@/lib/cart";
import { getShop } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";

interface ActionRailProps {
  product: FeedProduct;
  isActive?: boolean;
}

const shopLogoCache = new Map<number, string | null>();

function ShopRailAvatar({ product }: { product: FeedProduct }) {
  const shopId = product.shop_id ?? 1;
  const shopName = product.shop_name?.trim() || `Shop #${shopId}`;
  const initialLogo = product.shop_logo_url ?? shopLogoCache.get(shopId) ?? null;
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogo);

  useEffect(() => {
    const fromProduct = product.shop_logo_url?.trim();
    if (fromProduct) {
      shopLogoCache.set(shopId, fromProduct);
      setLogoUrl(fromProduct);
      return;
    }
    if (shopLogoCache.has(shopId)) {
      setLogoUrl(shopLogoCache.get(shopId) ?? null);
      return;
    }
    let alive = true;
    getShop(shopId)
      .then((shop) => {
        const url = shop.image_url?.trim() || null;
        shopLogoCache.set(shopId, url);
        if (alive) setLogoUrl(url);
      })
      .catch(() => {
        shopLogoCache.set(shopId, null);
      });
    return () => {
      alive = false;
    };
  }, [product.shop_logo_url, shopId]);

  return (
    <Link
      href={`/shop/${shopId}`}
      prefetch={false}
      className="pointer-events-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-[#C9A962]/50 bg-zinc-950/80 shadow-xl shadow-black/40 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:border-[#C9A962]/80 active:scale-95"
      aria-label={`${shopName}のショップを見る`}
      onClick={(e) => e.stopPropagation()}
    >
      <ShopLogo
        imageUrl={logoUrl}
        className="h-full w-full"
        size="sm"
      />
    </Link>
  );
}


function IconCart() {

  return (

    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-zinc-100">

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

}: {

  label: string;

  onClick?: (e: React.MouseEvent) => void;

  href?: string;

  children: React.ReactNode;

}) {

  const className =

    "pointer-events-auto flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/25 bg-white/10 text-zinc-100 shadow-xl shadow-black/40 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95";



  const inner = (

    <>

      {children}

      <span className="mt-1 text-[9px] font-semibold tracking-wide text-zinc-300">

        {label}

      </span>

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

      className={`feed-action-rail absolute right-4 z-30 flex flex-col items-center gap-5 transition-all duration-500 sm:right-6 ${

        isActive ? "opacity-100" : "pointer-events-none opacity-0"

      }`}

    >

      <ShopRailAvatar product={product} />

      <ProductInteractionControls

        productId={product.id}

        productName={product.name}

        variant="rail"

      />



      <ActionButton

        label="カート"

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

        <p className="pointer-events-none rounded-full border border-white/20 bg-black/60 px-3 py-1 text-[10px] text-zinc-100 backdrop-blur-md">

          {toast}

        </p>

      )}

    </div>

  );

}


