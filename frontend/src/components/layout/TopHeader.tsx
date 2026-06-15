"use client";

import Link from "next/link";

export function TopHeader() {
  return (
    <header className="feed-top-header pointer-events-none absolute top-0 right-0 left-0 z-30 px-4 pt-4">
      <div className="pointer-events-auto rounded-2xl border border-white/15 bg-black/35 px-4 py-3 shadow-lg backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            prefetch={false}
            className="text-sm font-bold tracking-[0.2em] text-zinc-50"
          >
            NEVERS
          </Link>
          <nav className="flex items-center gap-1">
            <Link
              href="/search"
              prefetch={false}
              className="rounded-full px-3 py-2 text-[11px] font-medium leading-relaxed text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              検索
            </Link>
            <Link
              href="/categories"
              prefetch={false}
              className="rounded-full px-3 py-2 text-[11px] font-medium leading-relaxed text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              Shop
            </Link>
            <Link
              href="/cart"
              prefetch={false}
              className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              aria-label="カート"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6h15l-1.5 9h-12z" />
                <circle cx="9" cy="20" r="1" />
                <circle cx="18" cy="20" r="1" />
              </svg>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
