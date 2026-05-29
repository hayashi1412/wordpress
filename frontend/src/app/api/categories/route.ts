import { NextResponse } from "next/server";
import {
  backendUrl,
  CACHE_HEADERS,
  PRODUCTS_CACHE_SECONDS,
} from "@/lib/api-backend";

export async function GET() {
  try {
    const res = await fetch(backendUrl("/api/categories"), {
      next: { revalidate: PRODUCTS_CACHE_SECONDS },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to fetch categories" },
        { status: res.status }
      );
    }
    const data = await res.json();
    return NextResponse.json(data, { headers: CACHE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Backend unavailable" }, { status: 502 });
  }
}
