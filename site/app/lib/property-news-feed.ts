import { createHash } from "node:crypto";
import { cache } from "react";
import { parseSpot, parseKun } from "./property-news-listings.mjs";
import { propertyNews, type PropertyNews } from "./property-news";
import { cleanSummary, readPageSummary } from "./property-news-summary.mjs";

const datedArticlePath = /^\/ru\/(?:\d{4}\/\d{2}\/\d{2}\/|articles\/)/;
const feeds = [
  { name: "Gazeta.uz", host: "gazeta.uz", url: "https://www.gazeta.uz/ru/rss/", articlePath: datedArticlePath },
  { name: "Spot.uz", host: "spot.uz", url: "https://www.spot.uz/ru/rss/", articlePath: datedArticlePath },
  { name: "UzDaily.uz", host: "uzdaily.uz", url: "https://www.uzdaily.uz/ru/rss/", articlePath: /^\/ru\/[^/]+\/$/ },
  { name: "Kapital.uz", host: "kapital.uz", url: "https://kapital.uz/feed/", articlePath: /^\/[^/]+\/$/ },
  { name: "Kun.uz", host: "kun.uz", url: "https://kun.uz/news/rss?lang=ru", articlePath: /^\/(?:ru\/)?news\/\d{4}\/\d{2}\/\d{2}\// },
  { name: "UzA", host: "uza.uz", url: "https://uza.uz/ru/rss", articlePath: /^\/ru\/posts\// },
] as const;

// Лента A.G.A. Estate: недвижимость Узбекистана, профильные законы и проекты застройщиков.
const topic = /недвижимост|ипотек|кадастр|новостро[йек]|жиль[еяюё]|жил(?:ой|ого|ых|ые)\s+(?:фонд|комплекс|дом)|купл[ия]-продаж[аи]\s+квартир|долево[егомую]+\s+строительств|рын(?:ок|ка|ке)\s+квартир|застройщик|градостроител|реновац|(?:^|[^\p{L}])ЖК(?=$|[^\p{L}])|жил(?:ая|ой)\s+недвижимост/iu;
const maxAge = 60 * 24 * 60 * 60 * 1000;
const localContext = /узбекистан|ташкент|самарканд|бухар[аеы]|андижан|ферган|наманган|кашкадар|сурхандар|хорезм|каракалпак|нукус|навои|джизак|сырдар/iu;
const unrelated = /fashion week|турнир|марафон|олимпиад|эстафет|футбол|концерт|благотворительности/iu;
const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const tashkentDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tashkent",
});
const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", mdash: "—", ndash: "–", laquo: "«", raquo: "»" };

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

function toNews(rawTitle: string, publishedAt: number, url: URL, name: string, ageLimit = maxAge): PropertyNews | null {
  const title = rawTitle.replace(/\s+/g, " ").trim();
  if (!title || unrelated.test(title) || title.length > 220 ||
      !Number.isFinite(publishedAt) || publishedAt > Date.now() || Date.now() - publishedAt > ageLimit) return null;
  url.search = "";
  const identity = url.hash ? `${url.href}|${publishedAt}|${title}` : url.href;
  return {
    id: "news-" + createHash("sha256").update(identity).digest("hex").slice(0, 16),
    date: tashkentDate.format(publishedAt),
    publishedAt: new Date(publishedAt).toISOString(),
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
        !feed.articlePath.test(url.pathname)) continue;
    const title = readField(item, "title");
    const localArticle = feed.host === "kun.uz" || feed.host === "uzdaily.uz" ||
      localContext.test(title + " " + readField(item, "description").replace(/<[^>]+>/g, " "));
    if (!topic.test(title) || !localArticle) continue;
    const article = toNews(title, Date.parse(readField(item, "pubDate")), url, feed.name);
    const summary = cleanSummary(readField(item, "description"), title);
    if (article) output.push(summary ? { ...article, summary } : article);
  }
  return output;
}

async function loadSpot(): Promise<PropertyNews[]> {
  const html = await fetchSource("https://www.spot.uz/ru/real-estate/");
  return parseSpot(html).flatMap(item => {
    const article = toNews(decodeText(item.title.replace(/<[^>]+>/g, " ")), item.publishedAt, new URL(item.url), "Spot.uz");
    return article ? [article] : [];
  });
}

async function loadKun(): Promise<PropertyNews[]> {
  const html = await fetchSource("https://kun.uz/ru/news/list");
  return parseKun(html).flatMap(item => {
    const title = decodeText(item.title.replace(/<[^>]+>/g, " "));
    const localBuilding = localContext.test(title) && /(?:здани[еяй]|этаж[а-яё]*|генплан)/iu.test(title);
    if (!topic.test(title) && !localBuilding) return [];
    const article = toNews(title, item.publishedAt, new URL(item.url), "Kun.uz");
    return article ? [article] : [];
  });
}

async function loadMurad(): Promise<PropertyNews[]> {
  const base = "https://mbc.uz";
  const html = await fetchSource(base + "/news");
  const articles: PropertyNews[] = [];
  for (const card of html.split('<div class="news-item">').slice(1)) {
    const date = card.match(/class="news-item__date">\s*(\d{2})\.(\d{2})\.(\d{4})\s*</);
    const heading = card.match(/class="news-item__name">\s*([^<]+)</)?.[1];
    const link = card.match(/href="(https:\/\/mbc\.uz\/news\/(?:company|cooperation)\/[^"?#]+)"/)?.[1];
    if (!date || !heading || !link || !topic.test(decodeText(heading))) continue;
    const article = toNews(decodeText(heading), Date.parse(`${date[3]}-${date[2]}-${date[1]}T00:00:00+05:00`), new URL(link), "Murad Buildings");
    if (article) articles.push(article);
  }
  return articles;
}

async function loadReview(): Promise<PropertyNews[]> {
  const base = "https://review.uz";
  const html = await fetchSource(base + "/tag/nedvijimost");
  const articles: PropertyNews[] = [];
  for (const card of html.split('<div class="article"').slice(1)) {
    const entry = card.match(/<h2 class="entry-title">\s*<a href="\s*([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const date = card.match(/<li class="publish-date">[\s\S]*?(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})/i);
    if (!entry || !date) continue;
    const title = decodeText(entry[2].replace(/<[^>]+>/g, " "));
    if (!topic.test(title)) continue;
    let url: URL;
    try {
      url = new URL(decodeText(entry[1]), base);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.hostname !== "review.uz" || !/^\/post\/[^/]+\/?$/.test(url.pathname)) continue;
    const publishedAt = Date.parse(`${date[3]}-${date[2]}-${date[1]}T${date[4]}:${date[5]}:00+05:00`);
    const article = toNews(title, publishedAt, url, "Review.uz");
    if (article) articles.push(article);
  }
  return articles;
}

async function loadCmwp(): Promise<PropertyNews[]> {
  const base = "https://cmwp.uz";
  const html = await fetchSource(base + "/news");
  const articles: PropertyNews[] = [];
  for (const [, path, card] of html.matchAll(/<a href="(\/news\/[^"?#]+)" class="news-card"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const date = card.match(/<time datetime="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})"/i)?.[1];
    const heading = card.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
    if (!date || !heading) continue;
    const title = decodeText(heading.replace(/<[^>]+>/g, " "));
    if (!topic.test(title) && !/New Tashkent|Hospitality Investment Forum|новый ташкент|офисн[а-яё]* рынок|торгов[а-яё]* рынок/iu.test(title)) continue;
    const url = new URL(path, base);
    const article = toNews(title, Date.parse(date + ":00+05:00"), url, "CMWP Uzbekistan");
    if (article) articles.push(article);
  }
  return articles;
}

async function loadNrg(): Promise<PropertyNews[]> {
  const base = "https://nrg-bi.uz";
  const html = await fetchSource(base + "/uz-ru/news");
  const articles: PropertyNews[] = [];
  for (const [, path, card] of html.matchAll(/<a href="(\/uz-ru\/news\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const date = card.match(/>(\d{1,2})\s+([а-яё]+)\s+(\d{4})</i);
    const heading = card.match(/class="[^"]*variant-text1Medium[^"]*">([^<]+)</)?.[1];
    if (!date || !heading || !topic.test(decodeText(heading))) continue;
    const publishedAt = russianDate(date[1], date[2], date[3]);
    const article = toNews(decodeText(heading), publishedAt, new URL(decodeText(path), base), "NRG-BI");
    if (article) articles.push(article);
  }
  return articles;
}

function russianDate(day: string, monthName: string, year: string) {
  const month = months.indexOf(monthName.toLowerCase()) + 1;
  return month ? Date.parse(`${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}T00:00:00+05:00`) : NaN;
}

async function loadMillennium(): Promise<PropertyNews[]> {
  const source = "https://millenniumhouse.uz/#news";
  const html = await fetchSource("https://millenniumhouse.uz/");
  const section = html.match(/<section\b[^>]*\bid="news"[^>]*>([\s\S]*?)<\/section>/i)?.[1] ?? "";
  const articles: PropertyNews[] = [];
  for (const [, card] of section.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)) {
    if (!/class="nc-tag">\s*Новость\s*</i.test(card)) continue;
    const date = card.match(/class="nc-d"><b>(\d{1,2})<\/b><span>([а-яё]+)<br\s*\/?>(\d{4})/i);
    const heading = card.match(/class="nc-h">([^<]+)</)?.[1];
    if (!date || !heading) continue;
    const title = decodeText(heading);
    if (!topic.test(title) && !/строительств|старт\s+продаж|сдач[аи]|ход\s+работ|ввод\s+в\s+эксплуатацию/iu.test(title)) continue;
    const article = toNews(title, russianDate(date[1], date[2], date[3]), new URL(source), "Millennium House", 2 * maxAge);
    if (article) articles.push(article);
  }
  return articles;
}

async function loadTelegramChannel(): Promise<PropertyNews[]> {
  const channel = "orient_luxury_uz";
  const html = await fetchSource(`https://t.me/s/${channel}`);
  const articles: PropertyNews[] = [];

  for (const [, card] of html.matchAll(/<div class="tgme_widget_message_wrap[^>]*>([\s\S]*?)(?=<div class="tgme_widget_message_wrap|<\/section>)/g)) {
    const post = card.match(/data-post="orient_luxury_uz\/(\d+)"/)?.[1];
    const timestamp = card.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
    const markup = card.match(/class="tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (!post || !timestamp || !markup || /agaestate\.uz\/news[#/]news-/i.test(markup)) continue;

    const body = decodeText(markup.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " "))
      .replace(/[\t ]+/g, " ").trim();
    if (!body || !topic.test(body) || unrelated.test(body) ||
        /\b\d+\s*(?:комн|х\s*ком)|площад[ььи:]|этаж\s*:|цена\s*:/iu.test(body)) continue;

    const title = body.split(/\r?\n/).map(line => line.trim()).find(Boolean) ?? "";
    const article = toNews(title, Date.parse(timestamp), new URL(`https://t.me/${channel}/${post}`), "Telegram · @orient_luxury_uz");
    if (article) articles.push(article);
  }

  return articles;
}

async function loadAvalon(): Promise<PropertyNews[]> {
  const base = "https://avalon.uz";
  const html = await fetchSource(`${base}/news`);
  const articles: PropertyNews[] = [];

  for (const card of html.split('<div class="card mb-4">').slice(1)) {
    const entry = card.match(/<h3>\s*<a href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
    const date = card.match(/<li class="nav-item">\s*(\d{1,2})\s+([а-яё]+)\s+(\d{4})\s*<\/li>/i);
    if (!entry || !date || !topic.test(decodeText(entry[2]))) continue;

    let url: URL;
    try {
      url = new URL(decodeText(entry[1]), base);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.hostname !== "avalon.uz" || !url.pathname.startsWith("/post/")) continue;

    const article = toNews(decodeText(entry[2]), russianDate(date[1], date[2], date[3]), url, "Avalon");
    if (article) articles.push(article);
  }

  return articles;
}

export const getDeveloperPromotions = cache(async () => {
  const base = "https://nrg-bi.uz";
  const promotions = new Map<string, { title: string; url: string; endsOn: string }>();
  const today = tashkentDate.format(Date.now());
  const html = await fetchSource(base + "/uz-ru/promotion").catch(() => "");
  for (const [, path, title, card] of html.matchAll(/<a\s+href="(\/uz-ru\/promotion\/[^"?#]+)"\s+aria-label="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const date = card.match(/>\s*до\s+(\d{1,2})\s+([а-яё]+)\s+(\d{4})\s*</i);
    if (!date || /^передача\s+ключей/iu.test(decodeText(title))) continue;
    const endsAt = russianDate(date[1], date[2], date[3]);
    if (!Number.isFinite(endsAt)) continue;
    const endsOn = tashkentDate.format(endsAt);
    if (endsOn < today) continue;
    const url = new URL(decodeText(path), base).href;
    promotions.set(url, { title: decodeText(title), url, endsOn });
  }
  if (promotions.size) return [...promotions.values()];
  // Проверенные предложения с официальной страницы на случай сбоя источника.
  return [
    { title: "BIG Foyda — выгода 15% на квартиры с ремонтом BIG+", path: "big_foyda-15", endsOn: "2027-01-10" },
    { title: "Biznez Imkoniyat от NRG-BI и Ipak Yuli Bank", path: "biznez-imkoniyat-ot-nrg-bi-i-ipak-yuli-bank", endsOn: "2027-05-20" },
    { title: "FIX Price — фиксированная цена", path: "fix-price-my-zamorozili-cenu!", endsOn: "2026-12-31" },
  ].filter(promo => promo.endsOn >= today).map(({ title, path, endsOn }) => ({
    title, endsOn, url: `${base}/uz-ru/promotion/${path}`,
  }));
});

function normalizeHeadline(title: string) {
  return title.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function headlineEvent(title: string) {
  if (/чирчик/u.test(title) && /этаж/u.test(title) && /(?:ташкент|здани)/u.test(title)) {
    return "tashkent-chirchiq-highrises";
  }
  if (/сенат\s+(?:узбекистана\s+)?одобрил\s+закон\s+о\s+долевом\s+строительстве/u.test(title)) {
    return "senate-approved-shared-construction";
  }
  if (/продаж[а-я]*\s+недвижимост/u.test(title) &&
      /(?:выросл[а-я]*|увеличил[а-я]*|рост)/u.test(title) &&
      /(?:16|шестнадцат)[а-я]*/u.test(title)) {
    return "uzbekistan-property-sales-growth-16-percent";
  }
  if (/^активность на рынке недвижимости узбекистана растет второй месяц подряд$/u.test(title)) {
    return "uzbekistan-property-sales-growth-16-percent";
  }
  return null;
}

function sameStory(first: PropertyNews, second: PropertyNews) {
  const a = normalizeHeadline(first.title);
  const b = normalizeHeadline(second.title);
  if (a === b) return true;
  const days = Math.abs(Date.parse(first.date) - Date.parse(second.date)) / 86_400_000;
  if (days > 7) return false;
  const event = headlineEvent(a);
  if (event && event === headlineEvent(b)) return true;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return shorter.split(" ").length >= 7 && longer.startsWith(shorter + " ");
}

export const getPropertyNews = cache(async (): Promise<PropertyNews[]> => {
  const results = await Promise.allSettled([...feeds.map(loadFeed), loadSpot(), loadKun(), loadMurad(), loadNrg(), loadMillennium(), loadAvalon(), loadReview(), loadCmwp(), loadTelegramChannel()]);
  const items = [...propertyNews, ...results.flatMap(result => result.status === "fulfilled" ? result.value : [])];
  const unique = new Map(items.map(article => [article.id, article]));
  const sorted = [...unique.values()].sort((a, b) => b.date.localeCompare(a.date) || b.title.length - a.title.length);
  const stories: PropertyNews[] = [];
  for (const article of sorted) {
    if (!stories.some(story => sameStory(story, article))) stories.push(article);
    if (stories.length === 16) break;
  }
  return Promise.all(stories.map(addSummary));
});

/** The short announcement that the publisher itself puts on the article page for link previews. */
async function addSummary(article: PropertyNews): Promise<PropertyNews> {
  if (article.summary || new URL(article.source.url).hash || article.source.url.startsWith("https://t.me/")) return article;
  try {
    const response = await fetch(article.source.url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) });
    const summary = response.ok ? readPageSummary(await response.text(), article.title, decodeText) : "";
    return summary ? { ...article, summary } : article;
  } catch {
    return article;
  }
}
