"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { filterTagSuggestions, formatTagLabel, getProductTags } from "@/lib/product-tags";
import type { WCTagItem } from "@/types/product-tag";

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
}

const inputClass =
  "glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-[#C9A962]/50";

export function TagInput({ value, onChange }: TagInputProps) {
  const [allTags, setAllTags] = useState<WCTagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getProductTags()
      .then(setAllTags)
      .catch(() => setError("タグの読み込みに失敗しました"))
      .finally(() => setLoading(false));
  }, []);

  const suggestions = useMemo(
    () => filterTagSuggestions(allTags, query, value),
    [allTags, query, value]
  );

  useEffect(() => {
    setHighlight(0);
  }, [query, suggestions.length]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const addTag = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const exists = value.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setQuery("");
      setOpen(false);
      return;
    }
    onChange([...value, trimmed]);
    setQuery("");
    setOpen(false);
    inputRef.current?.focus();
  };

  const removeTag = (name: string) => {
    onChange(value.filter((t) => t !== name));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (suggestions.length) {
        setOpen(true);
        setHighlight((h) => (h + 1) % suggestions.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (suggestions.length) {
        setOpen(true);
        setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length);
      }
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (open && suggestions[highlight]) {
        addTag(suggestions[highlight].name);
      } else if (query.trim()) {
        addTag(query);
      }
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">タグを読み込み中…</p>;
  }

  if (error) {
    return <p className="text-sm text-rose-300">{error}</p>;
  }

  return (
    <div ref={containerRef} className="relative">
      <span className="mb-2 block text-xs font-medium tracking-wider text-zinc-400">
        タグ
      </span>

      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {value.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-[#C9A962]/30 bg-[#C9A962]/10 px-3 py-1 text-xs text-[#E8D5A3]"
            >
              {formatTagLabel(tag)}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="ml-0.5 text-zinc-400 hover:text-rose-300"
                aria-label={`${tag} を削除`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => query.trim() && setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="タグ名を入力（既存タグが候補に表示されます）"
        className={inputClass}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
      />

      {open && query.trim() && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-white/10 bg-zinc-900/95 py-1 shadow-xl backdrop-blur-md"
        >
          {suggestions.map((tag, i) => (
            <li key={tag.id} role="option" aria-selected={i === highlight}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addTag(tag.name)}
                onMouseEnter={() => setHighlight(i)}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition ${
                  i === highlight
                    ? "bg-[#C9A962]/20 text-[#E8D5A3]"
                    : "text-zinc-200 hover:bg-white/5"
                }`}
              >
                <span>{formatTagLabel(tag.name)}</span>
                <span className="text-xs text-zinc-500">({tag.count})</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && query.trim() && suggestions.length === 0 && (
        <p className="absolute z-20 mt-1 w-full rounded-xl border border-white/10 bg-zinc-900/95 px-4 py-2.5 text-xs text-zinc-500 shadow-xl backdrop-blur-md">
          一致するタグがありません。Enter で「{query.trim()}」を追加できます
        </p>
      )}
    </div>
  );
}
