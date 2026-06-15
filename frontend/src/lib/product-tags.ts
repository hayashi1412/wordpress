import type { WCTagItem } from "@/types/product-tag";
import { apiUrl } from "@/lib/api-config";
import { backendUrl, fetchBackend } from "@/lib/api-backend";

export async function getProductTags(): Promise<WCTagItem[]> {
  if (typeof window === "undefined") {
    return fetchBackend<WCTagItem[]>("/api/product-tags", 300);
  }
  const res = await fetch(apiUrl("/api/product-tags"), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch product tags: ${res.status}`);
  }
  return res.json() as Promise<WCTagItem[]>;
}

/** 表示用: 先頭に # がなければ付与 */
export function formatTagLabel(name: string): string {
  const trimmed = name.trim();
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

/** 入力文字列に部分一致するタグ（既に選択済みを除く） */
export function filterTagSuggestions(
  tags: WCTagItem[],
  query: string,
  selected: string[],
  limit = 8
): WCTagItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const selectedLower = new Set(selected.map((t) => t.toLowerCase()));

  return tags
    .filter((tag) => {
      if (selectedLower.has(tag.name.toLowerCase())) return false;
      const name = tag.name.toLowerCase();
      const slug = tag.slug.toLowerCase();
      return name.includes(q) || slug.includes(q);
    })
    .sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      const aStarts = aName.startsWith(q) ? 0 : 1;
      const bStarts = bName.startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return b.count - a.count || aName.localeCompare(bName, "ja");
    })
    .slice(0, limit);
}
