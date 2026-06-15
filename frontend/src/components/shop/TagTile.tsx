"use client";

import type { TagItem } from "@/types/feed";

interface TagTileProps {
  tag: TagItem;
  selected: boolean;
  onSelect: () => void;
}

export function TagTile({ tag, selected, onSelect }: TagTileProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative h-28 w-[7.25rem] shrink-0 overflow-hidden rounded-xl border text-left transition-all ${
        selected
          ? "border-[#C9A962]/70 ring-2 ring-[#C9A962]/40"
          : "border-white/15 hover:border-[#C9A962]/35"
      }`}
    >
      {tag.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tag.image_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#C9A962]/20 to-zinc-900" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/20" />
      <p className="absolute right-3 bottom-3 left-3 text-xs font-semibold leading-relaxed text-[#E8D5A3]">
        {tag.name}
      </p>
    </button>
  );
}
