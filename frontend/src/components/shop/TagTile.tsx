"use client";

import { useState } from "react";
import type { TagItem } from "@/types/feed";

interface TagTileProps {
  tag: TagItem;
  selected: boolean;
  onSelect: () => void;
}

export function TagTile({ tag, selected, onSelect }: TagTileProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(tag.image_url && failedUrl !== tag.image_url);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative h-28 w-[7.25rem] shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#f5f0e6] to-zinc-100 text-left shadow-sm transition-all ${
        selected
          ? "ring-2 ring-[#C9A962]/50 shadow-[0_8px_28px_rgba(201,169,98,0.18)]"
          : "ring-1 ring-white/70 hover:ring-[#C9A962]/35"
      }`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tag.image_url!}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(tag.image_url ?? null)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
      <p className="absolute right-3 bottom-3 left-3 text-xs font-semibold leading-relaxed text-white drop-shadow-sm">
        {tag.name}
      </p>
    </button>
  );
}
