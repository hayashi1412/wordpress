import { NextRequest, NextResponse } from "next/server";
import {
  backendUrl,
  CACHE_HEADERS,
  PRODUCTS_CACHE_SECONDS,
} from "@/lib/api-backend";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const limit = request.nextUrl.searchParams.get("limit") ?? "12";

  try {
    const res = await fetch(
      backendUrl(`/api/products/${id}/related?limit=${encodeURIComponent(limit)}`),
      {
        next: { revalidate: PRODUCTS_CACHE_SECONDS },
        headers: { Accept: "application/json" },
      }
    );
    if (!res.ok) {
      return NextResponse.json({ error: "Not found" }, { status: res.status });
    }
    const data = await res.json();
    return NextResponse.json(data, { headers: CACHE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Backend unavailable" }, { status: 502 });
  }
}
