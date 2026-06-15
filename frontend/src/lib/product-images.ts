import type { FeedProduct } from "@/types/feed";

export function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url);
}

/** フィード・詳細で使う画像 URL 一覧（動画 URL は除外） */
export function collectProductImages(product: FeedProduct): string[] {
  const fromList = (product.image_urls ?? []).filter(
    (url) => url && !isVideoUrl(url)
  );
  const extras = [product.image_url].filter(
    (url): url is string => Boolean(url && !isVideoUrl(url))
  );
  return [...new Set([...fromList, ...extras])];
}
