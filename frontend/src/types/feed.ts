export interface FeedProduct {
  id: number;
  name: string;
  price: number;
  image_url: string | null;
  video_url: string | null;
  description: string | null;
  category: string | null;
  in_stock: boolean;
  colors: string[];
  sizes: string[];
}

export interface FeedProductList {
  items: FeedProduct[];
  total: number;
}

export interface CategoryItem {
  slug: string;
  name: string;
  count: number;
}

export interface PurchaseSelection {
  color: string;
  size: string;
}
