import { connection } from "next/server";
import { getPropertyNews } from "../../lib/property-news-feed";

export async function GET() {
  await connection();
  return Response.json(await getPropertyNews(), {
    headers: { "Cache-Control": "no-store" },
  });
}
