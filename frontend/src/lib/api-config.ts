/**
 * API ベース URL
 *
 * - ブラウザ（Next dev）: 相対パス → next.config の rewrites で FastAPI へ
 * - Capacitor / 静的アプリ: NEXT_PUBLIC_API_URL で FastAPI 直結（必須）
 * - サーバー（SSR）: INTERNAL_API_URL
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;

  const publicBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

  if (typeof window !== "undefined") {
    if (publicBase) {
      return `${publicBase}${normalized}`;
    }
    return normalized;
  }

  const internal =
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:3001";

  return `${internal.replace(/\/$/, "")}${normalized}`;
}

/** Capacitor WebView 上で動作しているか */
export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (
    window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}
