import { NextRequest, NextResponse } from "next/server";
import {
  backendUrl,
  CACHE_HEADERS,
  PRODUCTS_CACHE_SECONDS,
} from "@/lib/api-backend";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const path = `/api/products${qs ? `?${qs}` : ""}`;
  const following = request.nextUrl.searchParams.get("following") === "true";
  const auth = request.headers.get("authorization");

  const headers: Record<string, string> = { Accept: "application/json" };
  if (auth) {
    headers.Authorization = auth;
  }

  const isPrivate = following || Boolean(auth);

  try {
    const res = await fetch(backendUrl(path), {
      ...(isPrivate
        ? { cache: "no-store" as const }
        : { next: { revalidate: PRODUCTS_CACHE_SECONDS } }),
      headers,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return NextResponse.json(body, { status: res.status });
    }
    const data = await res.json();
    if (isPrivate) {
      return NextResponse.json(data);
    }
    return NextResponse.json(data, { headers: CACHE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Backend unavailable" }, { status: 502 });
  }
}
