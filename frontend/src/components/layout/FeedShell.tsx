"use client";

import type { ReactNode } from "react";

/** TikTok風フィード：スマホ幅（400px）で中央表示 */
export function FeedShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[100dvh] w-full justify-center bg-gradient-to-br from-slate-950 via-zinc-950 to-slate-900">
      <div className="relative h-full w-full max-w-[400px] overflow-hidden shadow-2xl shadow-black/50 ring-1 ring-white/5">
        {children}
      </div>
    </div>
  );
}
