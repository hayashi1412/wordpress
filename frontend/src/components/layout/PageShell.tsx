"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";

interface PageShellProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  backHref?: string;
  showFooter?: boolean;
}

const quickLinks = [
  { href: "/search", label: "検索" },
  { href: "/categories", label: "カテゴリー" },
  { href: "/sell", label: "出品" },
  { href: "/cart", label: "バッグ" },
  { href: "/account", label: "マイページ" },
];

export function PageShell({
  children,
  title,
  subtitle,
  backHref = "/",
  showFooter = false,
}: PageShellProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-zinc-950">
      <header className="sticky top-0 z-20 border-b border-white/15 bg-zinc-950/95 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-4">
          <Link
            href={backHref}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-lg text-zinc-300 transition hover:bg-white/10"
            aria-label="戻る"
          >
            ←
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium tracking-[0.25em] text-[#C9A962] uppercase">
              {title}
            </p>
            {subtitle && (
              <h1 className="truncate text-lg font-bold text-zinc-50">{subtitle}</h1>
            )}
          </div>
          <Link
            href="/"
            className="shrink-0 text-xs font-bold tracking-[0.2em] text-zinc-200"
          >
            NEVERS
          </Link>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-4 pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#C9A962]/40 hover:text-[#E8D5A3]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-5 pb-28">{children}</div>
      {showFooter && <SiteFooter />}
    </div>
  );
}
