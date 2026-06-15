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

import { useNavVisibility } from "./NavVisibilityContext";

import { isScrollContentNavRoute } from "./nav-routes";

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

}: PageShellProps) {

  const pathname = usePathname();

  const { setHidden } = useNavVisibility();

  const lastScrollY = useRef(0);

  const isChat = layout === "chat";

  const autoHide = isScrollContentNavRoute(pathname) && !isChat;

  const isTab = variant === "tab" || isChat;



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

    <div className="flex h-full min-h-0 flex-col bg-zinc-950">

      {!hideHeader && (
      <header className="sticky top-0 z-20 shrink-0 border-b border-white/15 bg-zinc-950/95 backdrop-blur-md">

        <div

          className={`flex items-center gap-4 px-[var(--space-page-x)] ${

            isTab ? "py-4" : "py-5"

          }`}

        >

          <Link

            href={backHref}

            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-lg text-zinc-300 transition hover:bg-white/10"

            aria-label="戻る"

          >

            ←

          </Link>

          <div className="min-w-0 flex-1">

            <p className="text-[10px] font-medium tracking-[0.25em] text-[#C9A962] uppercase">

              {title}

            </p>

            {subtitle && (

              <h1 className="truncate text-lg font-bold leading-snug text-zinc-50">

                {subtitle}

              </h1>

            )}

          </div>

          {isTab ? (

            <Link

              href="/search"

              prefetch={false}

              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 transition hover:bg-white/10"

              aria-label="検索"

            >

              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                <circle cx="11" cy="11" r="7" />

                <path d="M20 20L16 16" />

              </svg>

            </Link>

          ) : (

            <Link

              href="/"

              className="shrink-0 text-xs font-bold tracking-[0.2em] text-zinc-200"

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

          className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain"

          onScroll={handleScroll}

        >

          <div className="app-scroll-inner">{children}</div>

          {showFooter && (

            <div className="mt-10 border-t border-white/10 pt-8">

              <SiteFooter />

            </div>

          )}

        </div>

      )}



      {stickyFooter && (

        <div className="tab-sticky-footer relative z-50 shrink-0 border-t border-white/10 bg-zinc-950">

          {stickyFooter}

        </div>

      )}

    </div>

  );

}

