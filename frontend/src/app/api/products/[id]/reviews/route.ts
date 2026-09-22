import { NextResponse } from "next/server";
import { backendUrl, CACHE_HEADERS, PRODUCTS_CACHE_SECONDS } from "@/lib/api-backend";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();
  try {
    const res = await fetch(
      backendUrl(`/api/products/${encodeURIComponent(id)}/reviews${qs ? `?${qs}` : ""}`),
      {
        next: { revalidate: PRODUCTS_CACHE_SECONDS },
        headers: { Accept: "application/json" },
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to fetch reviews" },
        { status: res.status }
      );
    }
    const data = await res.json();
    return NextResponse.json(data, { headers: CACHE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Backend unavailable" }, { status: 502 });
  }
}
