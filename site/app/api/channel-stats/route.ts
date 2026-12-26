import { parseChannelPage, summarize } from "../../lib/channel-stats";
import { telegramChannel } from "../../lib/social-links";

export const maxDuration = 30;

const source = telegramChannel.replace("t.me/", "t.me/s/");
// Страница Telegram показывает около 20 сообщений, а альбом с фото занимает до десяти.
const PAGES = 15;

async function page(before?: number) {
  const response = await fetch(source + (before ? `?before=${before}` : ""), {
    headers: { "user-agent": "Mozilla/5.0", "accept-language": "en" },
    next: { revalidate: 900 }, signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Telegram ${response.status}`);
  return parseChannelPage(await response.text());
}

/** Только открытые данные канала: их видит любой посетитель t.me. */
export async function GET() {
  try {
    const first = await page();
    if (!first.posts.length) throw new Error("Telegram: пустая страница");
    const oldest = Math.min(...first.posts.map((post) => post.id));
    const older = await Promise.allSettled(Array.from({ length: PAGES - 1 }, (_, index) => oldest - index * 20)
      .filter((before) => before > 1).map((before) => page(before)));
    const pages = [first, ...older.flatMap((item) => item.status === "fulfilled" ? [item.value] : [])];
    return Response.json(summarize(pages), { headers: { "cache-control": "public, s-maxage=900" } });
  } catch {
    return Response.json({ error: "Telegram сейчас не отвечает" }, { status: 502 });
  }
}
