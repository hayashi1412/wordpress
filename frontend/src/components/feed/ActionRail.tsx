"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { FeedProduct } from "@/types/feed";

interface ActionRailProps {
  product: FeedProduct;
  isActive?: boolean;
}

function IconHeart({ filled }: { filled: boolean }) {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      className={filled ? "text-rose-400" : "text-zinc-100"}
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function IconCart() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-zinc-100">
      <path d="M6 6h15l-1.5 9h-12z" />
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M6 6L5 3H2" />
    </svg>
  );
}

function IconShare() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-zinc-100">
      <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7" />
      <path d="M12 16V4M12 4l4 4M12 4L8 8" />
    </svg>
  );
}

function ActionButton({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
  children: ReactNode;
}) {
  const className =
    "pointer-events-auto flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/25 bg-white/10 text-zinc-100 shadow-xl shadow-black/40 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95";

  const inner = (
    <>
      {children}
      <span className="mt-1 text-[9px] font-semibold tracking-wide text-zinc-300">
        {label}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className} aria-label={label}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={(e) => onClick?.(e)}
    >
      {inner}
    </button>
  );
}

export function ActionRail({ product, isActive = true }: ActionRailProps) {
  const [liked, setLiked] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div
      className={`absolute top-1/2 right-6 z-30 flex -translate-y-1/2 flex-col items-center gap-5 transition-all duration-500 sm:right-8 ${
        isActive ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <ActionButton
        label="Like"
        onClick={(e) => {
          e.stopPropagation();
          setLiked((v) => !v);
        }}
      >
        <IconHeart filled={liked} />
      </ActionButton>

      <ActionButton label="Cart" href="/cart">
        <IconCart />
      </ActionButton>

      <ActionButton
        label="Share"
        onClick={(e) => {
          e.stopPropagation();
          const url = `${window.location.origin}/?product=${product.id}`;
          if (navigator.share) {
            navigator.share({ title: product.name, url });
          } else {
            navigator.clipboard.writeText(url);
            setToast("Copied");
            setTimeout(() => setToast(null), 1500);
          }
        }}
      >
        <IconShare />
      </ActionButton>

      {toast && (
        <p className="pointer-events-none rounded-full border border-white/20 bg-black/60 px-3 py-1 text-[10px] text-zinc-100 backdrop-blur-md">
          {toast}
        </p>
      )}
    </div>
  );
}
