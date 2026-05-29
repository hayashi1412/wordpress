"use client";

import type { ReactNode } from "react";

interface PhoneFrameProps {
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * PCでも中央に浮かぶスマホサイズのフィード枠（9:16）
 */
export function PhoneFrame({ children, footer }: PhoneFrameProps) {
  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-gradient-to-br from-slate-950 via-zinc-950 to-slate-900 p-3 sm:p-6">
      <div className="phone-device relative flex h-[min(90dvh,820px)] w-[min(calc(100vw-1.5rem),400px)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-950 shadow-2xl shadow-black/70 ring-1 ring-white/10">
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
        {footer ? (
          <div className="relative z-30 shrink-0 border-t border-white/5 bg-zinc-950/80 backdrop-blur-md">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
