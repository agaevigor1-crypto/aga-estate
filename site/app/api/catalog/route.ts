import { NextRequest, NextResponse } from "next/server";
import { readFilters } from "../../catalog/filters";
import { getCardsByIds, getCatalogPage, getCatalogPins } from "../../lib/catalog-server";
import { getNewYearCampaign } from "../../lib/new-year-2027";

export const dynamic = "force-dynamic";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const requested = params.get("ids");
    if (requested !== null) {
      const ids = [...new Set(requested.split(","))].filter(id => uuid.test(id)).slice(0, 100);
      return NextResponse.json({ items: ids.length ? await getCardsByIds(ids) : [] }, { headers: { "Cache-Control": "no-store" } });
    }
    const filters = readFilters(params);
    const { offerIds } = getNewYearCampaign();
    const onlyIds = params.get("newYear") === "1" && offerIds.length ? offerIds : undefined;
    if (params.get("view") === "pins") return NextResponse.json({ pins: await getCatalogPins(filters, onlyIds) });
    const offset = Number(params.get("offset") ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) return NextResponse.json({ error: "Bad offset" }, { status: 400 });
    return NextResponse.json(await getCatalogPage(filters, offset, onlyIds), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("A.G.A Estate: catalog request failed", error);
    return NextResponse.json({ error: "Catalog unavailable" }, { status: 503 });
  }
}
