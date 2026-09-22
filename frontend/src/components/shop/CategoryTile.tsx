"use client";

import type { CategoryItem } from "@/types/feed";

interface CategoryTileProps {
  category: CategoryItem;
  selected: boolean;
  onSelect: () => void;
}

export function CategoryTile({ category, selected, onSelect }: CategoryTileProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative h-28 w-full overflow-hidden rounded-xl text-left shadow-sm transition-all ${
        selected
          ? "ring-2 ring-[#C9A962]/50 shadow-[0_8px_28px_rgba(201,169,98,0.18)]"
          : "ring-1 ring-white/70 hover:ring-[#C9A962]/35"
      }`}
    >
      {category.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={category.image_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#f5f0e6] to-zinc-100" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
      <p className="absolute right-3 bottom-3 left-3 text-xs font-semibold leading-relaxed text-white drop-shadow-sm">
        {category.name}
      </p>
    </button>
  );
}
