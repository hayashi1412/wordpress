import type { ShopItem } from "@/types/feed";
import { getShop } from "@/lib/products";

const shopNameCache = new Map<number, string>();
const shopLogoCache = new Map<number, string | null>();
const inflight = new Map<number, Promise<ShopItem>>();

export function getCachedShopName(shopId: number): string | undefined {
  return shopNameCache.get(shopId);
}

export function getCachedShopLogo(shopId: number): string | null | undefined {
  if (shopLogoCache.has(shopId)) return shopLogoCache.get(shopId) ?? null;
  return undefined;
}

export function primeShopCache(shop: ShopItem): void {
  const name = shop.name?.trim();
  if (name) shopNameCache.set(shop.id, name);
  if (shop.image_url !== undefined) {
    shopLogoCache.set(shop.id, shop.image_url?.trim() || null);
  }
}

export function primeShopFromProduct(
  shopId: number,
  shopName?: string | null,
  shopLogoUrl?: string | null
): void {
  const name = shopName?.trim();
  if (name) shopNameCache.set(shopId, name);
  if (shopLogoUrl !== undefined) {
    shopLogoCache.set(shopId, shopLogoUrl?.trim() || null);
  }
}

export function fetchShopCached(shopId: number): Promise<ShopItem> {
  const pending = inflight.get(shopId);
  if (pending) return pending;

  const request = getShop(shopId)
    .then((shop) => {
      primeShopCache(shop);
      return shop;
    })
    .finally(() => {
      inflight.delete(shopId);
    });

  inflight.set(shopId, request);
  return request;
}
