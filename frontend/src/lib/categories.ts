/** カテゴリー名をカテゴリー一覧ページのパスに変換 */
export function categoryExplorePath(category: string): string {
  const normalized = category.trim();
  if (!normalized) return "/categories";
  return `/category/${encodeURIComponent(normalized)}`;
}
