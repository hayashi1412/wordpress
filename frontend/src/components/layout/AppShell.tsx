"use client";

import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";

/** 全ページ共通：PCでは中央450pxのスマホ型カード、モバイルでは全幅 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#020617]">
      <div className="relative mx-auto flex h-screen w-full max-w-[450px] flex-col overflow-hidden bg-zinc-950 shadow-2xl">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
        <BottomNav />
      </div>
    </div>
  );
}
