"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface ProfileSettingsMenuProps {
  onLogout: () => void;
}

export function ProfileSettingsMenu({ onLogout }: ProfileSettingsMenuProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="liquid-glass-chip flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:text-zinc-700"
        aria-label="設定メニューを開く"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-[120] flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-label="メニューを閉じる"
            onClick={() => setOpen(false)}
          />
          <aside className="liquid-glass relative flex h-full w-[min(100%,280px)] flex-col border-l border-zinc-200">
            <div className="flex items-center justify-between px-5 py-4">
              <p className="text-sm font-semibold text-zinc-900">設定</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-500"
                aria-label="閉じる"
              >
                ×
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <Link
                href="/sell"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
              >
                出品する
              </Link>
              <Link
                href="/account/gifts"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
              >
                送ったギフト
              </Link>
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
              >
                カート
              </Link>
            </nav>

            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="w-full rounded-full border border-rose-500/30 bg-rose-950/30 py-3 text-sm font-semibold text-rose-300 transition hover:bg-rose-950/50"
              >
                ログアウト
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
