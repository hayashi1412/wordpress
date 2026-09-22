import type { WCCategoryItem } from "@/types/product-category";
import { apiUrl } from "@/lib/api-config";
import { backendUrl, fetchBackend } from "@/lib/api-backend";

export async function getProductCategories(): Promise<WCCategoryItem[]> {
  if (typeof window === "undefined") {
    return fetchBackend<WCCategoryItem[]>("/api/product-categories", 300);
  }
  const res = await fetch(apiUrl("/api/product-categories"), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch product categories: ${res.status}`);
  }
  return res.json() as Promise<WCCategoryItem[]>;
}

/** 親カテゴリー（parent === 0） */
export function getParentCategories(categories: WCCategoryItem[]): WCCategoryItem[] {
  return categories
    .filter((c) => c.parent === 0)
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

/** 選択した親の子孫カテゴリー（パス付きラベル） */
export function getChildCategoryOptions(
  categories: WCCategoryItem[],
  parentId: number
): { id: number; label: string; count: number }[] {
  const byId = new Map(categories.map((c) => [c.id, c]));

  function walk(
    pid: number,
    ancestors: string[]
  ): { id: number; label: string; count: number }[] {
    const children = categories
      .filter((c) => c.parent === pid)
      .sort((a, b) => a.name.localeCompare(b.name, "ja"));

    const result: { id: number; label: string; count: number }[] = [];
    for (const child of children) {
      const path = [...ancestors, child.name].join(" / ");
      result.push({ id: child.id, label: path, count: child.count });
      result.push(...walk(child.id, [...ancestors, child.name]));
    }
    return result;
  }

  if (!byId.has(parentId)) return [];
  return walk(parentId, []);
}

/** 葉カテゴリー ID から親子選択 UI 用の ID を解決 */
export function resolveCategoryChain(
  categories: WCCategoryItem[],
  leafId: number
): { parentId: number; childId: number } | null {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const leaf = byId.get(leafId);
  if (!leaf) return null;

  if (leaf.parent === 0) {
    return { parentId: leaf.id, childId: leaf.id };
  }

  let current = leaf;
  while (current.parent !== 0) {
    const parent = byId.get(current.parent);
    if (!parent) break;
    if (parent.parent === 0) {
      return { parentId: parent.id, childId: leafId };
    }
    current = parent;
  }

  return { parentId: leaf.parent, childId: leafId };
}
