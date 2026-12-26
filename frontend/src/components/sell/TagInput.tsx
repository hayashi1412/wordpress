"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { filterTagSuggestions, formatTagLabel, getProductTags } from "@/lib/product-tags";
import type { WCTagItem } from "@/types/product-tag";

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
}

const inputClass =
  "glass-panel w-full rounded-xl px-4 py-3.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-[#C9A962]/50";

export function TagInput({ value, onChange }: TagInputProps) {
  const [allTags, setAllTags] = useState<WCTagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadTags = useCallback(() => {
    setLoading(true);
    setError(null);
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      setLoading(false);
      setError("タグ候補の読み込みがタイムアウトしました（直接入力できます）");
    }, 8000);

    getProductTags()
      .then((rows) => {
        if (!timedOut) setAllTags(rows);
      })
      .catch(() => {
        if (!timedOut) setError("タグ候補を読み込めませんでした（直接入力できます）");
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (!timedOut) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadTags();
  }, [loadTags]);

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

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="block text-xs font-medium tracking-wider text-zinc-500">
          タグ
        </span>
        {loading && (
          <span className="text-[11px] text-zinc-400">候補を取得中…</span>
        )}
        {!loading && error && (
          <button
            type="button"
            onClick={loadTags}
            className="text-[11px] font-medium text-[#A88632] underline"
          >
            再読み込み
          </button>
        )}
      </div>
      {error && (
        <p className="mb-2 text-[11px] text-zinc-500">{error}</p>
      )}

      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {value.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-[#C9A962]/30 bg-[#C9A962]/10 px-3 py-1 text-xs text-[#A88632]"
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
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50/95 py-1 shadow-xl backdrop-blur-md"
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
                    ? "bg-[#C9A962]/20 text-[#A88632]"
                    : "text-zinc-700 hover:bg-zinc-50"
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
        <p className="absolute z-20 mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50/95 px-4 py-2.5 text-xs text-zinc-500 shadow-xl backdrop-blur-md">
          一致するタグがありません。Enter で「{query.trim()}」を追加できます
        </p>
      )}
    </div>
  );
}
