"use client";

import type { ShopItem } from "@/types/feed";

import { ShopLogo } from "./ShopLogo";
import { ShopProfileFollowBar } from "./ShopProfileGrid";
interface ShopProfileHeaderProps {
  shop: ShopItem;
  shopId: number;
  followerCount?: number;
  onFollowerCountChange?: (count: number) => void;
}

export function ShopProfileHeader({
  shop,
  shopId,
  followerCount = 0,
  onFollowerCountChange,
}: ShopProfileHeaderProps) {
  return (    <section className="profile-card profile-card-top shop-profile-header relative overflow-hidden rounded-t-3xl border border-b-0 border-white/10 p-5">
      <div
        className="pointer-events-none absolute -top-10 -right-6 h-28 w-28 rounded-full bg-[#C9A962]/12 blur-3xl"
        aria-hidden
      />

      <div className="relative flex items-center gap-5">
        <div className="profile-avatar-ring shrink-0 rounded-full p-[2px]">
          <ShopLogo
            imageUrl={shop.image_url}
            className="h-[72px] w-[72px] overflow-hidden rounded-full"
            size="md"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-semibold text-zinc-100">{shop.name}</p>
          <p className="truncate text-sm text-[#C9A962]/90">@shop{shopId}</p>
        </div>
      </div>

      <div className="relative mt-4 flex justify-around gap-1 text-center">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold tabular-nums text-zinc-50">
            {shop.product_count}
          </p>
          <p className="text-[11px] text-zinc-500">投稿</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold tabular-nums text-zinc-50">
            {followerCount.toLocaleString()}
          </p>
          <p className="text-[11px] text-zinc-500">フォロワー</p>
        </div>
      </div>

      <ShopProfileFollowBar
        shopId={shopId}
        shopName={shop.name}
        onFollowerCountChange={onFollowerCountChange}
      />
    </section>
  );
}
