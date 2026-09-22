/** 下部ナビのルートタブ（戻るボタンは表示しない） */
export function isMainTabRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/categories" ||
    pathname === "/cart" ||
    pathname === "/account"
  );
}

/** スクロールでナビを隠すコンテンツ系タブ */
export function isScrollContentNavRoute(pathname: string): boolean {
  return (
    pathname === "/categories" ||
    pathname.startsWith("/categories/") ||
    pathname === "/search" ||
    pathname.startsWith("/search/") ||
    pathname.startsWith("/product/") ||
    pathname === "/cart" ||
    pathname.startsWith("/cart/") ||
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname.startsWith("/shop/")
  );
}

/** ホームフィード用のフル下部ナビ */
export function isFeedNavRoute(pathname: string): boolean {
  return pathname === "/";
}
