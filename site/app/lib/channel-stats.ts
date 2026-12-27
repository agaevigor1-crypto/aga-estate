export type ChannelPost = { id: number; at: string; views: number; title: string };
export type ChannelPage = { subscribers: number | null; posts: ChannelPost[] };
export type ChannelStats = {
  subscribers: number | null; today: number; week: number; averageViews: number;
  counted: number; since: string | null; weekComplete: boolean;
  days: { date: string; posts: number; views: number }[]; top: ChannelPost[]; recent: ChannelPost[];
};

/** «1.2K» → 1200: Telegram сокращает большие числа. */
export function parseCount(text: string): number {
  const match = text.replace(/[\s,]/g, "").match(/^([\d.]+)([KM]?)$/i);
  if (!match) return 0;
  return Math.round(Number(match[1]) * ({ K: 1000, M: 1000000 }[match[2].toUpperCase()] ?? 1));
}

const plain = (html: string) => html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function titleOf(block: string): string {
  const start = block.lastIndexOf("js-message_text");
  if (start < 0) return "Без текста";
  const text = plain(block.slice(block.indexOf(">", start) + 1).split("tgme_widget_message_footer")[0]);
  const lines = text.split("\n").map((item) => item.trim())
    .filter((item) => (item.match(/\p{L}/gu)?.length ?? 0) >= 4 && !/A\.G\.A|^#|^(?:Телефон|Район):/.test(item));
  // «Срочно» или «НОВОСТРОЙКА» ни о чём не говорит: берём первую строку хотя бы из трёх слов.
  const line = lines.find((item) => item.split(/\s+/).length >= 3) ?? lines.join(" · ");
  return (line || "Без текста").slice(0, 90);
}

export function parseChannelPage(html: string): ChannelPage {
  const counter = html.match(/counter_value">([^<]+)<\/span>\s*<span class="counter_type">subscribers?</)
    ?? html.match(/tgme_header_counter">([^<]+?)\s+subscribers?/);
  const posts = html.split("tgme_widget_message_wrap").slice(1).flatMap((block) => {
    const id = block.match(/data-post="[^"/]+\/(\d+)"/)?.[1];
    const at = block.match(/<time datetime="([^"]+)"/)?.[1];
    if (!id || !at) return [];
    const views = block.match(/tgme_widget_message_views">([^<]+)</)?.[1] ?? "0";
    return [{ id: Number(id), at, views: parseCount(views), title: titleOf(block) }];
  });
  return { subscribers: counter ? parseCount(counter[1]) : null, posts };
}

/** Снимок делается, только когда модератор открыл страницу, поэтому между соседними может быть несколько дней. */
export function subscriberGrowth(rows: { date: string; subscribers: number }[]) {
  return rows.map((row, index) => {
    const previous = rows[index + 1];
    return {
      ...row,
      change: previous ? row.subscribers - previous.subscribers : 0,
      days: previous ? Math.round((Date.parse(row.date) - Date.parse(previous.date)) / 86400_000) : 0,
    };
  });
}

const tashkentDay = (value: string | Date) => new Date(new Date(value).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

export function summarize(pages: ChannelPage[], now = new Date()): ChannelStats {
  const posts = [...new Map(pages.flatMap((page) => page.posts).map((post) => [post.id, post])).values()]
    .sort((a, b) => b.id - a.id);
  const days = new Map<string, { date: string; posts: number; views: number }>();
  for (const post of posts) {
    const date = tashkentDay(post.at);
    const day = days.get(date) ?? { date, posts: 0, views: 0 };
    day.posts += 1;
    day.views += post.views;
    days.set(date, day);
  }
  const weekAgo = now.getTime() - 7 * 86400_000;
  return {
    subscribers: pages.find((page) => page.subscribers !== null)?.subscribers ?? null,
    today: days.get(tashkentDay(now))?.posts ?? 0,
    week: posts.filter((post) => new Date(post.at).getTime() >= weekAgo).length,
    averageViews: posts.length ? Math.round(posts.reduce((sum, post) => sum + post.views, 0) / posts.length) : 0,
    counted: posts.length,
    since: posts.at(-1)?.at ?? null,
    // Telegram отдаёт ограниченную глубину: при частых постах неделя целиком может не поместиться.
    weekComplete: posts.some((post) => new Date(post.at).getTime() < weekAgo) || (posts.at(-1)?.id ?? 0) <= 20,
    days: [...days.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14),
    top: [...posts].sort((a, b) => b.views - a.views || b.id - a.id).slice(0, 5),
    recent: posts.slice(0, 20),
  };
}
