"use client";

import { useRouter } from "next/navigation";
import type { ButtonHTMLAttributes, MouseEvent } from "react";

interface BackButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  fallbackHref?: string;
  variant?: "header" | "overlay";
}

const VARIANT_CLASS: Record<NonNullable<BackButtonProps["variant"]>, string> = {
  header:
    "liquid-glass-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg text-zinc-500 transition hover:text-zinc-900",
  overlay:
    "liquid-glass-chip pointer-events-auto absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-30 flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-500 transition hover:text-zinc-900",
};

export function BackButton({
  fallbackHref = "/",
  variant = "header",
  className,
  onClick,
  ...props
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;

    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={className ?? VARIANT_CLASS[variant]}
      aria-label="戻る"
      {...props}
    >
      ←
    </button>
  );
}
