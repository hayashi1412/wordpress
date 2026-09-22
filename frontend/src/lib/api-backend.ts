/** FastAPI バックエンドへのサーバー側フェッチ（ISR キャッシュ付き） */

const DEFAULT_ORIGIN = "http://127.0.0.1:3001";

export const PRODUCTS_CACHE_SECONDS = Number(
  process.env.PRODUCTS_REVALIDATE_SECONDS ?? 300
);

export function backendOrigin(): string {
  return (process.env.INTERNAL_API_URL ?? DEFAULT_ORIGIN).replace(/\/$/, "");
}

export function backendUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${backendOrigin()}${normalized}`;
}

export async function fetchBackend<T>(
  path: string,
  revalidate = PRODUCTS_CACHE_SECONDS
): Promise<T> {
  const res = await fetch(backendUrl(path), {
    next: { revalidate },
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Backend error: ${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}

export const CACHE_HEADERS = {
  "Cache-Control": `public, s-maxage=${PRODUCTS_CACHE_SECONDS}, stale-while-revalidate=${PRODUCTS_CACHE_SECONDS * 2}`,
};
