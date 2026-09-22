"use client";



import Link from "next/link";

import { usePathname } from "next/navigation";

import {
  useCallback,

  useEffect,

  useRef,

  type ReactNode,

  type UIEvent,

} from "react";

import { BackButton } from "./BackButton";
import { useNavVisibility } from "./NavVisibilityContext";

import { isMainTabRoute, isScrollContentNavRoute } from "./nav-routes";

import { SiteFooter } from "./SiteFooter";



interface PageShellProps {

  children: ReactNode;

  title: string;

  subtitle?: string;

  backHref?: string;

  showFooter?: boolean;

  variant?: "default" | "tab";

  stickyFooter?: ReactNode;

  layout?: "default" | "chat";

  hideHeader?: boolean;

  /** hideHeader 時に左上の戻るボタンを表示（商品詳細など独自配置時は false） */
  overlayBack?: boolean;

  /** スクロール領域のページ余白を外す（商品詳細の全画面画像など） */
  flush?: boolean;

}



const SCROLL_HIDE_DELTA = 10;



export function PageShell({

  children,

  title,

  subtitle,

  backHref = "/",

  showFooter = false,

  variant = "default",

  stickyFooter,

  layout = "default",

  hideHeader = false,

  overlayBack = true,

  flush = false,

}: PageShellProps) {

  const pathname = usePathname();

  const { setHidden } = useNavVisibility();

  const lastScrollY = useRef(0);

  const isChat = layout === "chat";

  const autoHide = isScrollContentNavRoute(pathname) && !isChat;

  const isTab = variant === "tab" || isChat;

  const showBack = !isMainTabRoute(pathname);



  useEffect(() => {

    setHidden(false);

    lastScrollY.current = 0;

  }, [pathname, setHidden]);



  const handleScroll = useCallback(

    (e: UIEvent<HTMLDivElement>) => {

      if (!autoHide) return;

      const el = e.currentTarget;

      const y = el.scrollTop;

      const delta = y - lastScrollY.current;



      if (y <= 24) {

        setHidden(false);

      } else if (delta > SCROLL_HIDE_DELTA) {

        setHidden(true);

      } else if (delta < -SCROLL_HIDE_DELTA) {

        setHidden(false);

      }



      lastScrollY.current = y;

    },

    [autoHide, setHidden]

  );



  return (

    <div className="relative flex h-full min-h-0 flex-col bg-transparent">

      {hideHeader && showBack && overlayBack && (
        <BackButton variant="overlay" fallbackHref={backHref} />
      )}

      {!hideHeader && (
      <header className="liquid-glass-bar sticky top-0 z-20 shrink-0">

        <div

          className={`flex items-center gap-4 px-[var(--space-page-x)] ${

            isTab ? "py-4" : "py-5"

          }`}

        >

          {showBack ? (
            <BackButton fallbackHref={backHref} />
          ) : (
            <span className="h-10 w-10 shrink-0" aria-hidden />
          )}

          <div className="min-w-0 flex-1 pr-2">

            <p className="text-[10px] font-medium tracking-[0.25em] text-[#C9A962] uppercase">

              {title}

            </p>

            {subtitle && (

              <h1 className="truncate text-lg font-bold leading-snug text-zinc-900">

                {subtitle}

              </h1>

            )}

          </div>

          {isTab ? (

            <span className="h-10 w-10 shrink-0" aria-hidden />

          ) : (

            <Link

              href="/"

              className="shrink-0 text-xs font-bold tracking-[0.2em] text-zinc-700"

            >

              NEVERS

            </Link>

          )}

        </div>

      </header>
      )}



      {isChat ? (

        <div className="page-chat-body flex min-h-0 flex-1 flex-col overflow-hidden">

          {children}

        </div>

      ) : (

        <div

          className={`app-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain${flush ? " app-scroll--flush" : ""}`}

          onScroll={handleScroll}

        >

          <div className={`app-scroll-inner${flush ? " min-h-full" : ""}`}>{children}</div>

          {showFooter && (

            <div className="mt-10 pt-8">

              <SiteFooter />

            </div>

          )}

        </div>

      )}



      {stickyFooter && (

        <div className="tab-sticky-footer liquid-glass-bar-bottom relative z-50 shrink-0">

          {stickyFooter}

        </div>

      )}

    </div>

  );

}

