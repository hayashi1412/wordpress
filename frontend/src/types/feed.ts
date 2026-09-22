export interface FeedProduct {

  id: number;

  name: string;

  price: number;

  shipping_fee?: number;

  shop_id: number;

  shop_name: string | null;

  shop_logo_url: string | null;

  image_url: string | null;

  image_urls: string[];

  video_url: string | null;

  description: string | null;

  category: string | null;

  tags: string[];

  in_stock: boolean;

  colors: string[];

  sizes: string[];

  status?: string | null;

}



export interface FeedProductList {

  items: FeedProduct[];

  total: number;

}



export interface CategoryItem {

  slug: string;

  name: string;

  count: number;

  image_url?: string | null;

}



export interface TagItem {

  slug: string;

  name: string;

  image_url?: string | null;

}



export interface ShopItem {

  id: number;

  name: string;

  product_count: number;

  image_url?: string | null;

}



export interface PurchaseSelection {

  color: string;

  size: string;

}

export type FeedMode = "recommended" | "following";


