import { NextRequest, NextResponse } from "next/server";
import { getListingSuggestions } from "../../lib/listing-suggestions-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 160);
  if (query.length < 3) return NextResponse.json({ suggestions: [] });
  try {
    return NextResponse.json({ suggestions: await getListingSuggestions(query) }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 503 });
  }
}
