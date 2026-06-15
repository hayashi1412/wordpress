"use client";



import { useCallback, useEffect, useState } from "react";

import Link from "next/link";



import { usePurchase } from "@/contexts/PurchaseContext";

import { ProductInteractionControls } from "@/components/interactions/ProductInteractionControls";

import { getToken } from "@/lib/auth";

import {

  fetchShopFollowStatus,

  FOLLOW_UPDATED_EVENT,

  toggleShopFollow,

} from "@/lib/follows";

import type { FeedProduct } from "@/types/feed";



interface ShopProfileFollowBarProps {

  shopId: number;

  shopName: string;

  onFollowerCountChange?: (count: number) => void;

}



const actionButtonBase =

  "flex min-w-0 flex-1 items-center justify-center rounded-full py-2.5 text-xs font-semibold tracking-wide transition active:scale-[0.98]";



export function ShopProfileFollowBar({

  shopId,

  shopName,

  onFollowerCountChange,

}: ShopProfileFollowBarProps) {

  const [following, setFollowing] = useState(false);

  const [hasToken, setHasToken] = useState(false);

  const [followLoading, setFollowLoading] = useState(false);

  const [followError, setFollowError] = useState<string | null>(null);



  const applyStatus = useCallback(

    (nextFollowing: boolean, count: number) => {

      setFollowing(nextFollowing);

      onFollowerCountChange?.(count);

    },

    [onFollowerCountChange]

  );



  const loadFollowStatus = useCallback(async () => {

    try {

      const status = await fetchShopFollowStatus(shopId);

      applyStatus(status.following, status.follower_count);

      setFollowError(null);

    } catch {

      setFollowError("フォロー情報を読み込めませんでした");

    }

  }, [applyStatus, shopId]);



  useEffect(() => {

    setHasToken(!!getToken());

    void loadFollowStatus();

  }, [loadFollowStatus]);



  useEffect(() => {

    const onUpdate = () => void loadFollowStatus();

    window.addEventListener(FOLLOW_UPDATED_EVENT, onUpdate);

    return () => window.removeEventListener(FOLLOW_UPDATED_EVENT, onUpdate);

  }, [loadFollowStatus]);



  const handleFollow = async () => {

    if (!hasToken || followLoading) return;

    setFollowLoading(true);

    setFollowError(null);

    try {

      const status = await toggleShopFollow(shopId, following);

      applyStatus(status.following, status.follower_count);

    } catch (err) {

      setFollowError(err instanceof Error ? err.message : "フォロー操作に失敗しました");

    } finally {

      setFollowLoading(false);

    }

  };



  return (

    <div className="shop-profile-follow-bar mt-4">

      <div className="flex gap-2">

        {hasToken ? (

          <>

            <button

              type="button"

              onClick={() => void handleFollow()}

              disabled={followLoading}

              className={`${actionButtonBase} disabled:cursor-not-allowed disabled:opacity-60 ${

                following

                  ? "border border-white/20 bg-white/10 text-zinc-200 hover:bg-white/15"

                  : "border border-[#C9A962]/45 bg-[#C9A962]/20 text-[#E8D5A3] hover:bg-[#C9A962]/30"

              }`}

              aria-pressed={following}

            >

              {followLoading ? "処理中…" : following ? "フォロー中" : "フォロー"}

            </button>

            <Link

              href={`/shop/${shopId}/message`}

              className={`${actionButtonBase} border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10`}

              aria-label={`${shopName}にメッセージ`}

            >

              メッセージ

            </Link>

          </>

        ) : (

          <>

            <Link

              href="/account"

              className={`${actionButtonBase} border border-[#C9A962]/45 bg-[#C9A962]/20 text-[#E8D5A3] hover:bg-[#C9A962]/30`}

            >

              ログインしてフォロー

            </Link>

            <Link

              href="/account"

              className={`${actionButtonBase} border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10`}

            >

              メッセージ

            </Link>

          </>

        )}

      </div>

      {followError && (

        <p className="mt-2 text-center text-[10px] text-rose-300">{followError}</p>

      )}

    </div>

  );

}



interface ShopProfileGridProps {

  products: FeedProduct[];

  loadingMore?: boolean;

}



function ProfileGridCell({ product }: { product: FeedProduct }) {

  const { openPurchase } = usePurchase();

  const image = product.image_url ?? product.image_urls?.[0] ?? null;



  return (

    <li className="shop-profile-grid__cell relative">

      <button

        type="button"

        onClick={() => openPurchase(product)}

        className="shop-profile-grid__button"

        aria-label={product.name}

      >

        {image ? (

          // eslint-disable-next-line @next/next/no-img-element

          <img src={image} alt="" loading="lazy" decoding="async" />

        ) : (

          <span className="shop-profile-grid__placeholder">{product.name}</span>

        )}

      </button>

      <ProductInteractionControls

        productId={product.id}

        productName={product.name}

        variant="overlay"

        skipStatsFetch

      />

    </li>

  );

}



export function ShopProfileGrid({ products, loadingMore }: ShopProfileGridProps) {

  if (products.length === 0) {

    return (

      <div className="flex flex-col items-center px-8 py-12 text-center">

        <p className="text-sm text-zinc-400">まだ投稿がありません</p>

      </div>

    );

  }



  return (

    <>

      <ul className="shop-profile-grid">

        {products.map((product) => (

          <ProfileGridCell key={product.id} product={product} />

        ))}

      </ul>

      {loadingMore && (

        <p className="py-4 text-center text-sm text-zinc-400">読み込み中…</p>

      )}

    </>

  );

}


