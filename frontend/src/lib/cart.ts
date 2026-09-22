/**
 * ブラウザ内カート（localStorage）
 * WooCommerce 商品 ID を保持。サーバー /api/v1/cart はローカル DB 前提のため未使用。
 */

import type { FeedProduct } from "@/types/feed";
import type { Cart, CartItem } from "@/types/cart";
import type { Product } from "@/types/product";

const STORAGE_KEY = "nevers_local_cart";

export const CART_UPDATED_EVENT = "nevers-cart-updated";

interface StoredCartItem {
  product_id: number;
  quantity: number;
  product: Product;
}

function readRaw(): StoredCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredCartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function notifyCartUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
}

function writeRaw(items: StoredCartItem[]): void {
  if (typeof window === "undefined") {
    throw new Error("カートはブラウザ上でのみ利用できます");
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    notifyCartUpdated();
  } catch {
    throw new Error("カートの保存に失敗しました。ブラウザの設定を確認してください");
  }
}

function feedToProduct(product: FeedProduct): Product {
  return {
    id: product.id,
    wp_id: product.id,
    title: product.name,
    description: product.description,
    price: product.price,
    shipping_fee: product.shipping_fee ?? 0,
    in_stock: product.in_stock !== false,
    video_url: product.video_url,
    thumbnail_url: product.image_url ?? product.video_url,
  };
}

function toCartItem(row: StoredCartItem): CartItem {
  return {
    id: row.product_id,
    product_id: row.product_id,
    quantity: row.quantity,
    product: row.product,
  };
}

function buildCart(items: StoredCartItem[]): Cart {
  const cartItems = items.map(toCartItem);
  const total_amount = cartItems.reduce(
    (sum, item) =>
      sum +
      item.product.price * item.quantity +
      (item.product.shipping_fee && item.product.shipping_fee > 0 ? item.product.shipping_fee : 0),
    0
  );
  const item_count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  return {
    id: 0,
    items: cartItems,
    total_amount,
    item_count,
  };
}

export function addToCart(product: FeedProduct, quantity = 1): Promise<void> {
  if (quantity < 1) {
    return Promise.reject(new Error("数量が不正です"));
  }

  const items = readRaw();
  const productSnapshot = feedToProduct(product);
  const existing = items.find((i) => i.product_id === product.id);

  if (existing) {
    existing.quantity += quantity;
    existing.product = productSnapshot;
  } else {
    items.push({
      product_id: product.id,
      quantity,
      product: productSnapshot,
    });
  }

  writeRaw(items);
  return Promise.resolve();
}

export function getCart(): Promise<Cart> {
  return Promise.resolve(buildCart(readRaw()));
}

export function updateCartItem(itemId: number, quantity: number): Promise<void> {
  const items = readRaw();
  const item = items.find((i) => i.product_id === itemId);
  if (!item) return Promise.reject(new Error("Item not found"));
  if (quantity < 1) return Promise.reject(new Error("Invalid quantity"));
  item.quantity = quantity;
  writeRaw(items);
  return Promise.resolve();
}

export function removeCartItem(itemId: number): Promise<void> {
  const next = readRaw().filter((i) => i.product_id !== itemId);
  writeRaw(next);
  return Promise.resolve();
}
