/** 商品件数などの一覧件数表示（表記ゆれ防止） */
export function formatItemCount(count: number): string {
  return `${count.toLocaleString("ja-JP")}件`;
}

/** 一覧ヘッダー用：読み込み済み / 全体 */
export function formatProductListCount(loaded: number, total: number): string {
  if (total <= 0) return "";
  if (loaded >= total) return formatItemCount(total);
  return `${formatItemCount(loaded)} / ${formatItemCount(total)}`;
}