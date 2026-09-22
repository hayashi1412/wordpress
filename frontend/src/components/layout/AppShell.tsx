"use client";

import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { EveConsultFixedButton } from "@/components/eve/EveConsultFixedButton";
import { NavVisibilityProvider } from "./NavVisibilityContext";
import { useBottomNavHeight } from "./useBottomNavHeight";

function AppShellFrame({ children }: { children: ReactNode }) {
  const navRef = useBottomNavHeight<HTMLElement>();

  return (
    <div className="app-shell-ambient min-h-screen w-full">
      <div className="app-shell-frame app-shell-glass relative mx-auto h-[100dvh] max-h-[100dvh] w-full max-w-[450px] overflow-hidden">
        <div className="app-main h-full min-h-0 overflow-hidden">{children}</div>
        <EveConsultFixedButton />
        <BottomNav ref={navRef} />
      </div>
    </div>
  );
}

/** 全ページ共通：PCでは中央450pxのスマホ型カード、モバイルでは全幅 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <NavVisibilityProvider>
      <AppShellFrame>{children}</AppShellFrame>
    </NavVisibilityProvider>
  );
}
