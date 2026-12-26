"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const emptySubscribe = () => () => {};

interface ProfileSettingsMenuProps {
  onLogout: () => void;
}

export function ProfileSettingsMenu({ onLogout }: ProfileSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const drawer =
    open && mounted
      ? createPortal(
          <div className="fixed inset-0 z-[200] flex justify-center">
            <button
              type="button"
              className="absolute inset-0 bg-black/45"
              aria-label="メニューを閉じる"
              onClick={() => setOpen(false)}
            />
            <div className="pointer-events-none relative flex h-full w-full max-w-[450px] justify-end">
              <aside
                role="dialog"
                aria-modal="true"
                aria-label="設定メニュー"
                className="pointer-events-auto relative flex h-full w-[min(100%,280px)] flex-col border-l border-zinc-200 bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
                  <p className="text-sm font-semibold text-zinc-900">設定</p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-xl leading-none text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                    aria-label="閉じる"
                  >
                    ×
                  </button>
                </div>

                <nav className="flex-1 overflow-y-auto px-3 py-4">
                  <Link
                    href="/sell"
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
                  >
                    出品する
                  </Link>
                  <Link
                    href="/account/gifts"
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
                  >
                    送ったギフト
                  </Link>
                  <Link
                    href="/cart"
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
                  >
                    カート
                  </Link>
                  <Link
                    href="/account/profile/edit"
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
                  >
                    プロフィールを編集
                  </Link>
                </nav>

                <div className="border-t border-zinc-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onLogout();
                    }}
                    className="w-full rounded-full border border-rose-200 bg-rose-50 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    ログアウト
                  </button>
                </div>
              </aside>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="liquid-glass-chip flex h-9 w-9 items-center justify-center rounded-full text-zinc-600 transition hover:text-zinc-900"
        aria-label="設定メニューを開く"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {drawer}
    </>
  );
}
