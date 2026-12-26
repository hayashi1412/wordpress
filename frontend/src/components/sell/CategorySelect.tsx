"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  "glass-panel w-full appearance-none rounded-xl px-4 py-3.5 text-sm text-zinc-900 outline-none focus:border-[#C9A962]/50 disabled:cursor-not-allowed disabled:opacity-50";

export function CategorySelect({
  parentId,
  childId,
  onParentChange,
  onChildChange,
}: CategorySelectProps) {
  const [categories, setCategories] = useState<WCCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(() => {
    setLoading(true);
    setError(null);
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      setLoading(false);
      setError("カテゴリーの読み込みがタイムアウトしました");
    }, 10000);

    getProductCategories()
      .then((rows) => {
        if (!timedOut) setCategories(rows);
      })
      .catch(() => {
        if (!timedOut) setError("カテゴリーの読み込みに失敗しました");
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (!timedOut) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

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
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadCategories}
          className="shrink-0 text-xs font-semibold underline"
        >
          再試行
        </button>
      </div>
    );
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
              {cat.name}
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
              {opt.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
