/** ホームフィード用のフル下部ナビ */
export function isFeedNavRoute(pathname: string): boolean {
  return pathname === "/";
}

/** スクロールでナビを隠すコンテンツ系タブ */
export function isScrollContentNavRoute(pathname: string): boolean {
  return (
    pathname === "/categories" ||
    pathname.startsWith("/categories/") ||
    pathname === "/search" ||
    pathname.startsWith("/search/") ||
    pathname === "/cart" ||
    pathname.startsWith("/cart/") ||
    pathname === "/account" ||
    (pathname.startsWith("/account/") && !pathname.startsWith("/account/eve")) ||
    pathname.startsWith("/shop/")
  );
}
