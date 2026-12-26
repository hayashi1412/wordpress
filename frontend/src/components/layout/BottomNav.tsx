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
  feedMode,
}: {
  href: string;
  label: string;
  active: boolean;
  children: ReactNode;
  scroll?: boolean;
  compact?: boolean;
  feedMode?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      scroll={scroll ?? true}
      className={`flex flex-col items-center gap-0.5 rounded-xl transition-all duration-200 ${
        compact ? "px-0.5 py-1.5 text-[9px]" : "px-1 py-2 text-[10px]"
      } font-semibold ${
        feedMode
          ? active
            ? "text-[#A88632]"
            : "text-zinc-500 hover:text-white"
          : active
            ? "text-[#A88632]"
            : "text-zinc-500 hover:text-zinc-800"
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
    pathname.startsWith("/categories/") ||
    pathname.startsWith("/category/") ||
    pathname.startsWith("/tag/");
  const cartActive = pathname === "/cart" || pathname.startsWith("/cart/");
  const accountActive =
    pathname === "/account" || pathname.startsWith("/account/");

  return (
    <nav
      ref={ref}
      aria-label="メインメニュー"
      aria-hidden={hidden}
      className={`bottom-nav pointer-events-auto absolute inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-out ${
        feedMode
          ? "px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2"
          : "liquid-glass-bar-bottom pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5"
      } ${hidden ? "translate-y-full pointer-events-none" : "translate-y-0"}`}
    >
      <div
        className={
          feedMode
            ? "feed-bottom-bar grid grid-cols-5 items-end gap-1 px-1 py-2"
            : "grid grid-cols-5 items-center gap-1 px-4 py-0.5"
        }
      >
        <NavLink href="/" label="ホーム" active={homeActive} scroll={false} compact={!feedMode} feedMode={feedMode}>
          <HomeIcon active={homeActive} />
        </NavLink>

        <NavLink href="/categories" label="ショッピング" active={shopActive} compact={!feedMode} feedMode={feedMode}>
          <ShopIcon active={shopActive} />
        </NavLink>

        <div
          className={`flex flex-col items-center gap-0.5 ${feedMode ? "pb-0.5" : "py-0.5"}`}
        >
          <Link
            href="/create"
            prefetch={false}
            aria-label="出品または投稿"
            className={`liquid-glass-accent flex items-center justify-center rounded-full font-light text-white transition hover:brightness-110 active:scale-95 ${
              feedMode ? "-mt-4 h-12 w-12 text-2xl" : "h-10 w-10 text-xl"
            }`}
          >
            +
          </Link>
          <span className="sr-only">作成</span>
        </div>

        <NavLink href="/cart" label="カート" active={cartActive} compact={!feedMode} feedMode={feedMode}>
          <CartIcon active={cartActive} />
        </NavLink>

        <NavLink href="/account" label="マイページ" active={accountActive} compact={!feedMode} feedMode={feedMode}>
          <UserIcon active={accountActive} />
        </NavLink>
      </div>
    </nav>
  );
});

BottomNav.displayName = "BottomNav";
