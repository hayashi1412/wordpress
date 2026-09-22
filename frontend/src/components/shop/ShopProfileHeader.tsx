"use client";

import type { ShopItem } from "@/types/feed";

import { ShopLogo } from "./ShopLogo";
import { ShopProfileActions } from "./ShopProfileActions";

interface ShopProfileHeaderProps {
  shop: ShopItem;
  shopId: number;
  shopHandle?: string;
  followerCount?: number;
  onFollowerCountChange?: (count: number) => void;
}

export function ShopProfileHeader({
  shop,
  shopId,
  shopHandle,
  followerCount = 0,
  onFollowerCountChange,
}: ShopProfileHeaderProps) {
  const handle = shopHandle ?? `@shop${shopId}`;

  return (
    <section className="profile-hero">
      <div className="flex items-start gap-3.5">
        <div className="profile-avatar-ring shrink-0 rounded-full p-[2px]">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-zinc-50 ring-1 ring-white/10">
            <ShopLogo
              imageUrl={shop.image_url}
              className="h-full w-full"
              size="md"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="truncate text-base font-semibold text-zinc-900">{shop.name}</p>
          <p className="truncate text-sm text-[#C9A962]/85">{handle}</p>
          <p className="mt-1.5 text-xs text-zinc-500">ショップページ</p>
        </div>

        <ShopProfileActions
          shopId={shopId}
          shopName={shop.name}
          onFollowerCountChange={onFollowerCountChange}
        />
      </div>

      <div className="profile-stats">
        <div className="profile-stat">
          <p className="text-base font-semibold tabular-nums text-zinc-900">
            {shop.product_count}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500">出品</p>
        </div>
        <div className="profile-stat">
          <p className="text-base font-semibold tabular-nums text-zinc-900">—</p>
          <p className="mt-0.5 text-[10px] text-zinc-500">投稿</p>
        </div>
        <div className="profile-stat">
          <p className="text-base font-semibold tabular-nums text-zinc-900">
            {followerCount.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500">フォロワー</p>
        </div>
      </div>

      <p className="mt-3 min-h-[1.25rem] text-sm leading-relaxed text-zinc-500" aria-hidden>
        &nbsp;
      </p>
    </section>
  );
}
