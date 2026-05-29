import { NextResponse } from "next/server";
import { backendUrl } from "@/lib/api-backend";

export async function GET() {
  try {
    const res = await fetch(backendUrl("/api/source"), {
      next: { revalidate: 30 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json({ source: "unknown" }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ source: "unknown" }, { status: 502 });
  }
}
