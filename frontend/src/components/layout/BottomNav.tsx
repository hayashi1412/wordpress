"use client";

import { forwardRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNavVisibility } from "./NavVisibilityContext";
import { isFeedNavRoute } from "./nav-routes";

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1H9v-6H5a1 1 0 01-1-1v-9.5z" />
    </svg>
  );
}

function ShopIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function CartIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <path d="M6 6h15l-1.5 9h-12L6 6z" />
      <circle cx="9" cy="20" r="1.2" />
      <circle cx="18" cy="20" r="1.2" />
    </svg>
  );
}

function UserIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6" />
    </svg>
  );
}

function NavLink({
  href,
  label,
  active,
  children,
  scroll,
  compact,
}: {
  href: string;
  label: string;
  active: boolean;
  children: ReactNode;
  scroll?: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      scroll={scroll ?? true}
      className={`flex flex-col items-center gap-0.5 rounded-xl transition-all duration-200 ${
        compact ? "px-0.5 py-1.5 text-[9px]" : "px-1 py-2 text-[10px]"
      } font-semibold ${
        active
          ? "bg-[#C9A962]/20 text-[#E8D5A3]"
          : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
      }`}
    >
      {children}
      <span>{label}</span>
    </Link>
  );
}

/** 全ページ共通の下部ナビ */
export const BottomNav = forwardRef<HTMLElement>(function BottomNav(_, ref) {
  const pathname = usePathname();
  const { hidden } = useNavVisibility();
  const feedMode = isFeedNavRoute(pathname);

  const homeActive = pathname === "/";
  const shopActive =
    pathname === "/categories" ||
    pathname.startsWith("/search") ||
    pathname.startsWith("/categories/");
  const cartActive = pathname === "/cart" || pathname.startsWith("/cart/");
  const accountActive =
    pathname === "/account" || pathname.startsWith("/account/");

  return (
    <nav
      ref={ref}
      aria-label="メインメニュー"
      aria-hidden={hidden}
      className={`bottom-nav pointer-events-auto absolute inset-x-0 bottom-0 z-40 border-t border-white/10 bg-zinc-950/95 backdrop-blur-xl transition-transform duration-300 ease-out ${
        feedMode
          ? "px-3 pt-2 pb-[max(0.875rem,env(safe-area-inset-bottom))]"
          : "px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      } ${hidden ? "translate-y-full pointer-events-none" : "translate-y-0"}`}
    >
      <div
        className={
          feedMode
            ? "grid grid-cols-5 items-end gap-1 rounded-2xl border border-white/15 bg-zinc-900/80 px-1 py-2"
            : "grid grid-cols-5 items-center gap-1 py-0.5"
        }
      >
        <NavLink href="/" label="ホーム" active={homeActive} scroll={false} compact={!feedMode}>
          <HomeIcon active={homeActive} />
        </NavLink>

        <NavLink href="/categories" label="ショッピング" active={shopActive} compact={!feedMode}>
          <ShopIcon active={shopActive} />
        </NavLink>

        <div
          className={`flex flex-col items-center gap-0.5 ${
            feedMode ? "pb-0.5" : "py-0.5"
          }`}
        >
          <Link
            href="/sell"
            prefetch={false}
            aria-label="商品を出品"
            className={`flex items-center justify-center rounded-full border-2 border-[#C9A962]/60 bg-[#C9A962] font-light text-zinc-950 shadow-lg shadow-[#C9A962]/20 transition hover:scale-105 active:scale-95 ${
              feedMode
                ? "-mt-5 h-12 w-12 text-2xl"
                : "h-10 w-10 text-xl"
            }`}
          >
            +
          </Link>
          <span className="sr-only">出品</span>
        </div>

        <NavLink href="/cart" label="カート" active={cartActive} compact={!feedMode}>
          <CartIcon active={cartActive} />
        </NavLink>

        <NavLink href="/account" label="マイページ" active={accountActive} compact={!feedMode}>
          <UserIcon active={accountActive} />
        </NavLink>
      </div>
    </nav>
  );
});

BottomNav.displayName = "BottomNav";
