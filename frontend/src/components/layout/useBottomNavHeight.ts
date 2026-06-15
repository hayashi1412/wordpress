"use client";

import { useEffect, useRef } from "react";
import { useNavVisibility } from "./NavVisibilityContext";

const COLLAPSED_NAV_PADDING =
  "max(0.5rem, env(safe-area-inset-bottom, 0px))";

/** 下部ナビの実測高さ（非表示時は safe-area のみ）を CSS 変数に反映 */
export function useBottomNavHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const { hidden } = useNavVisibility();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const apply = () => {
      const keyboardOpen =
        document.documentElement.dataset.keyboardOpen === "true";

      if (hidden || keyboardOpen) {
        document.documentElement.dataset.navHidden = "true";
        document.documentElement.style.setProperty(
          "--bottom-nav-total",
          COLLAPSED_NAV_PADDING
        );
        document.documentElement.style.setProperty("--bottom-nav-height", "0px");
        return;
      }

      document.documentElement.dataset.navHidden = "false";
      const nav = el.getBoundingClientRect().height;
      const total = Math.ceil(nav + 8);
      document.documentElement.style.setProperty("--bottom-nav-total", `${total}px`);
      document.documentElement.style.setProperty("--bottom-nav-height", `${nav}px`);
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    window.addEventListener("resize", apply);

    const vv = window.visualViewport;
    const onViewportChange = () => apply();
    vv?.addEventListener("resize", onViewportChange);
    vv?.addEventListener("scroll", onViewportChange);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
      vv?.removeEventListener("resize", onViewportChange);
      vv?.removeEventListener("scroll", onViewportChange);
      delete document.documentElement.dataset.navHidden;
    };
  }, [hidden]);

  return ref;
}
