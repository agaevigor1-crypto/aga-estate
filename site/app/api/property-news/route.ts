import { connection } from "next/server";
import { getPropertyNews } from "../../lib/property-news-feed";

export async function GET() {
  await connection();
  // The Telegram channel reads this feed. Publisher announcements are for the site and Instagram only,
  // so the format of channel posts stays the same.
  const news = (await getPropertyNews()).map((article) =>
    article.id.startsWith("news-") ? { ...article, summary: undefined } : article);
  return Response.json(news, {
    headers: { "Cache-Control": "no-store" },
  });
}
