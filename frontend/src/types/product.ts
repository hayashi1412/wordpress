export interface Product {
  id: number;
  wp_id?: number | null;
  title: string;
  short_description?: string | null;
  description: string | null;
  price: number;
  shipping_fee?: number;
  sku?: string | null;
  categories?: string | null;
  tags?: string | null;
  in_stock: boolean;
  video_url: string | null;
  thumbnail_url: string | null;
}

export interface ProductListResponse {
  items: Product[];
  total: number;
}
