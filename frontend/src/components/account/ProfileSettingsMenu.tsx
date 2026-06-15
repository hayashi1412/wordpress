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
        className="rounded-full border border-white/10 px-3 py-2.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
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
          <aside className="relative flex h-full w-[min(100%,280px)] flex-col border-l border-white/10 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <p className="text-sm font-semibold text-zinc-100">設定</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-300"
                aria-label="閉じる"
              >
                ×
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <Link
                href="/sell"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-200 hover:bg-white/5"
              >
                出品する
              </Link>
              <Link
                href="/account/eve"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-200 hover:bg-white/5"
              >
                Eve
              </Link>
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm text-zinc-200 hover:bg-white/5"
              >
                カート
              </Link>
            </nav>

            <div className="border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
