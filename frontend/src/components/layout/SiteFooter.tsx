"use client";

import Link from "next/link";

const links = [
  { href: "/categories", label: "カテゴリー" },
  { href: "/search", label: "検索" },
  { href: "/shipping", label: "配送・送料" },
  { href: "/contact", label: "お問い合わせ" },
  { href: "/legal", label: "特定商取引法" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-zinc-950 px-5 py-8 text-center">
      <p className="text-sm font-bold tracking-[0.25em] text-zinc-300">NEVERS</p>
      <p className="mt-2 text-xs text-zinc-500">大切なあなたの、笑顔のために。</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-4">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} prefetch={false} className="text-xs text-zinc-300 hover:text-[#C9A962]">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </footer>
  );
}
