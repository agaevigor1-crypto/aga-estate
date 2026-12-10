import { createHash } from "node:crypto";
import { cache } from "react";
import { propertyNews, type PropertyNews } from "./property-news";

const feeds = [
  { name: "Gazeta.uz", host: "gazeta.uz", url: "https://www.gazeta.uz/ru/rss/" },
  { name: "Spot.uz", host: "spot.uz", url: "https://www.spot.uz/ru/rss/" },
] as const;

// Лента A.G.A. Estate: недвижимость Узбекистана, профильные законы и проекты застройщиков.
const topic = /недвижимост|ипотек|кадастр|новостро[йек]|жиль[еяюё]|жил(?:ой|ого|ых|ые)\s+(?:фонд|комплекс|дом)|купл[ия]-продаж[аи]\s+квартир|долево[егомую]+\s+строительств|рын(?:ок|ка|ке)\s+квартир|застройщик|(?:^|[^\p{L}])ЖК(?=$|[^\p{L}])|жил(?:ая|ой)\s+недвижимост/iu;
const maxAge = 60 * 24 * 60 * 60 * 1000;
const localContext = /узбекистан|ташкент|самарканд|бухар[аеы]|андижан|ферган|наманган|кашкадар|сурхандар|хорезм|каракалпак|нукус|навои|джизак|сырдар/iu;
const unrelated = /fashion week|турнир|марафон|олимпиад|эстафет|футбол|концерт|благотворительности/iu;
const tashkentDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tashkent",
});
const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

function decodeText(value: string) {
  return value.trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entity, code: string) => {
      if (!code.startsWith("#")) return entities[code] ?? entity;
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    });
}

function readField(item: string, tag: string) {
  return decodeText(item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"))?.[1] ?? "");
}

function toNews(rawTitle: string, publishedAt: number, url: URL, name: string): PropertyNews | null {
  const title = rawTitle.replace(/\s+/g, " ").trim();
  if (!topic.test(title) || unrelated.test(title) || title.length > 220 ||
      !Number.isFinite(publishedAt) || publishedAt > Date.now() || Date.now() - publishedAt > maxAge) return null;
  url.search = "";
  url.hash = "";
  return {
    id: "news-" + createHash("sha256").update(url.href).digest("hex").slice(0, 16),
    date: tashkentDate.format(publishedAt),
    title,
    source: { name, url: url.href },
  };
}

async function fetchSource(url: string) {
  const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(6000) });
  return response.ok ? response.text() : "";
}

async function loadFeed(feed: (typeof feeds)[number]): Promise<PropertyNews[]> {
  const xml = await fetchSource(feed.url);
  const output: PropertyNews[] = [];
  for (const [, item] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {

    let url: URL;
    try {
      url = new URL(readField(item, "link"), feed.url);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.hostname.replace(/^www\./, "") !== feed.host ||
        !/^\/ru\/(?:\d{4}\/\d{2}\/\d{2}\/|articles\/)/.test(url.pathname)) continue;
    const title = readField(item, "title");
    if (!localContext.test(title + " " + readField(item, "description").replace(/<[^>]+>/g, " "))) continue;
    const article = toNews(title, Date.parse(readField(item, "pubDate")), url, feed.name);
    if (article) output.push(article);
  }
  return output;
}

async function loadMurad(): Promise<PropertyNews[]> {
  const base = "https://mbc.uz";
  const html = await fetchSource(base + "/news");
  const articles: PropertyNews[] = [];
  for (const card of html.split('<div class="news-item">').slice(1)) {
    const date = card.match(/class="news-item__date">\s*(\d{2})\.(\d{2})\.(\d{4})\s*</);
    const heading = card.match(/class="news-item__name">\s*([^<]+)</)?.[1];
    const link = card.match(/href="(https:\/\/mbc\.uz\/news\/(?:company|cooperation)\/[^"?#]+)"/)?.[1];
    if (!date || !heading || !link) continue;
    const article = toNews(decodeText(heading), Date.parse(`${date[3]}-${date[2]}-${date[1]}T00:00:00+05:00`), new URL(link), "Murad Buildings");
    if (article) articles.push(article);
  }
  return articles;
}

async function loadNrg(): Promise<PropertyNews[]> {
  const base = "https://nrg-bi.uz";
  const html = await fetchSource(base + "/uz-ru/news");
  const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const articles: PropertyNews[] = [];
  for (const [, path, card] of html.matchAll(/<a href="(\/uz-ru\/news\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const date = card.match(/>(\d{1,2})\s+([а-яё]+)\s+(\d{4})</i);
    const heading = card.match(/class="[^"]*variant-text1Medium[^"]*">([^<]+)</)?.[1];
    if (!date || !heading) continue;
    const month = months.indexOf(date[2].toLowerCase()) + 1;
    if (!month) continue;
    const publishedAt = Date.parse(`${date[3]}-${String(month).padStart(2, "0")}-${date[1].padStart(2, "0")}T00:00:00+05:00`);
    const article = toNews(decodeText(heading), publishedAt, new URL(decodeText(path), base), "NRG-BI");
    if (article) articles.push(article);
  }
  return articles;
}

export const getPropertyNews = cache(async (): Promise<PropertyNews[]> => {
  const results = await Promise.allSettled([...feeds.map(loadFeed), loadMurad(), loadNrg()]);
  const items = [...propertyNews, ...results.flatMap(result => result.status === "fulfilled" ? result.value : [])];
  const unique = new Map(items.map(article => [article.id, article]));
  return [...unique.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 16);
});
