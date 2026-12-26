"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { EveConsultAvatar } from "@/components/eve/EveConsultAvatar";
import { EVE_LABEL, EVE_MESSAGE_PATH, isEveMessageRoute } from "@/lib/eve";

function ChatBadgeIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M5 4h14a2 2 0 012 2v9a2 2 0 01-2 2H9l-4 3V6a2 2 0 012-2z" />
    </svg>
  );
}

function shouldShowEveButton(pathname: string): boolean {
  if (isEveMessageRoute(pathname)) return false;
  if (pathname.includes("/message")) return false;
  return true;
}

/** 全画面共通: 右上固定の Eve 相談ボタン */
export function EveConsultFixedButton() {
  const pathname = usePathname();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setKeyboardOpen(document.documentElement.dataset.keyboardOpen === "true");
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-keyboard-open"],
    });
    return () => observer.disconnect();
  }, []);

  if (!shouldShowEveButton(pathname) || keyboardOpen) {
    return null;
  }

  return (
    <Link
      href={EVE_MESSAGE_PATH}
      prefetch={false}
      aria-label={EVE_LABEL}
      className="pointer-events-auto absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3.5 z-[55] block h-10 w-10 transition hover:scale-105 active:scale-95"
    >
      <span className="relative block h-10 w-10">
        <span className="liquid-glass-accent block h-full w-full overflow-hidden rounded-full p-px">
          <span className="block h-full w-full overflow-hidden rounded-full">
            <EveConsultAvatar size={38} className="h-full w-full" />
          </span>
        </span>
        <span
          className="absolute -bottom-0.5 -left-0.5 flex h-[17px] w-[17px] items-center justify-center rounded-full border border-white bg-[#C9A962] text-zinc-950 shadow-sm"
          aria-hidden
        >
          <ChatBadgeIcon />
        </span>
      </span>
    </Link>
  );
}
