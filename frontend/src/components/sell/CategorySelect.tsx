"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getChildCategoryOptions,
  getParentCategories,
  getProductCategories,
} from "@/lib/product-categories";
import type { WCCategoryItem } from "@/types/product-category";

interface CategorySelectProps {
  parentId: number | "";
  childId: number | "";
  onParentChange: (parentId: number | "") => void;
  onChildChange: (childId: number | "") => void;
}

const selectClass =
  "glass-panel w-full appearance-none rounded-xl px-4 py-3.5 text-sm text-zinc-100 outline-none focus:border-[#C9A962]/50 disabled:cursor-not-allowed disabled:opacity-50";

export function CategorySelect({
  parentId,
  childId,
  onParentChange,
  onChildChange,
}: CategorySelectProps) {
  const [categories, setCategories] = useState<WCCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getProductCategories()
      .then(setCategories)
      .catch(() => setError("カテゴリーの読み込みに失敗しました"))
      .finally(() => setLoading(false));
  }, []);

  const parents = useMemo(() => getParentCategories(categories), [categories]);

  const childOptions = useMemo(() => {
    if (parentId === "") return [];
    const opts = getChildCategoryOptions(categories, parentId);
    if (opts.length > 0) return opts;
    const parent = categories.find((c) => c.id === parentId);
    if (!parent) return [];
    return [{ id: parent.id, label: parent.name, count: parent.count }];
  }, [categories, parentId]);

  const handleParentChange = (value: string) => {
    onParentChange(value ? Number(value) : "");
    onChildChange("");
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">カテゴリーを読み込み中…</p>;
  }

  if (error) {
    return <p className="text-sm text-rose-300">{error}</p>;
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          親カテゴリー
        </span>
        <select
          value={parentId === "" ? "" : String(parentId)}
          onChange={(e) => handleParentChange(e.target.value)}
          className={selectClass}
          required
        >
          <option value="">親カテゴリーを選択</option>
          {parents.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}（{cat.count}）
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
          子カテゴリー
        </span>
        <select
          value={childId === "" ? "" : String(childId)}
          onChange={(e) => onChildChange(e.target.value ? Number(e.target.value) : "")}
          className={selectClass}
          disabled={parentId === ""}
          required
        >
          <option value="">
            {parentId === "" ? "先に親カテゴリーを選択" : "子カテゴリーを選択"}
          </option>
          {childOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}（{opt.count}）
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
