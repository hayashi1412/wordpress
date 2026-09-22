/** タグ名をタグ一覧ページのパスに変換 */
export function tagExplorePath(tag: string): string {
  const normalized = tag.trim().replace(/^#+/, "");
  if (!normalized) return "/categories";
  return `/tag/${encodeURIComponent(normalized)}`;
}

export function formatTagLabel(tag: string): string {
  const normalized = tag.trim().replace(/^#+/, "");
  return normalized ? `#${normalized}` : "";
}
