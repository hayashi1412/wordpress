import { NextRequest, NextResponse } from "next/server";

interface ZipcloudResult {
  address1: string;
  address2: string;
  address3: string;
}

interface ZipcloudResponse {
  status: number;
  message: string | null;
  results: ZipcloudResult[] | null;
}

export async function GET(request: NextRequest) {
  const zip = (request.nextUrl.searchParams.get("zip") ?? "").replace(/\D/g, "");
  if (zip.length !== 7) {
    return NextResponse.json({ region: null, message: "郵便番号は7桁で入力してください" }, { status: 400 });
  }

  try {
    const res = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${zip}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ region: null, message: "住所の取得に失敗しました" }, { status: 502 });
    }

    const data = (await res.json()) as ZipcloudResponse;
    if (data.status !== 200 || !data.results?.length) {
      return NextResponse.json({
        region: null,
        message: data.message ?? "該当する住所が見つかりませんでした",
      });
    }

    const hit = data.results[0];
    const region = `${hit.address1}${hit.address2}${hit.address3}`;
    return NextResponse.json({ region, message: null });
  } catch {
    return NextResponse.json({ region: null, message: "住所の取得に失敗しました" }, { status: 502 });
  }
}
