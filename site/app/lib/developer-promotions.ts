const nrg = "https://nrg-bi.uz/uz-ru/promotion";
const murad = "https://mbc.uz/news";
const months = "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(" ");

export type DeveloperPromotion = {
  title: string;
  href: string;
  image: string;
  endsOn: string;
};

const tashkentDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tashkent" });

function clean(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|#160);/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

function endDate(text: string) {
  const match = text.match(/(?:до|по)\s+(\d{1,2})\s+([а-я]+)\s+(20\d{2})/iu);
  if (!match) return null;
  const month = months.indexOf(match[2].toLowerCase()) + 1;
  const day = Number(match[1]);
  if (!month || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(Number(match[3]), month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  const iso = date.toISOString().slice(0, 10);
  return iso >= tashkentDate.format(new Date()) ? iso : null;
}

function approvedUrl(value: string, base: string, hosts: string[]) {
  try {
    const url = new URL(value.replace(/&amp;/g, "&"), base);
    return url.protocol === "https:" && hosts.includes(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

async function readPage(url: string) {
  const response = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Developer source unavailable");
  return response.text();
}

async function getNrgPromotions(): Promise<DeveloperPromotion[]> {
  const html = await readPage(nrg);
  const promotions: DeveloperPromotion[] = [];
  const cards = html.matchAll(/<a\s+href="([^"]+)"\s+aria-label="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);
  for (const [, path, title, body] of cards) {
    if (!path.startsWith("/uz-ru/promotion/")) continue;
    const href = approvedUrl(path, nrg, ["nrg-bi.uz"]);
    const image = approvedUrl(body.match(/<img\b[^>]*\bsrc="([^"]+)"/i)?.[1] ?? "", nrg, ["s3.bi.group", "nrg-bi.uz"]);
    const endsOn = endDate(clean(body));
    if (href && image && image !== nrg && endsOn && !promotions.some((item) => item.href === href)) {
      promotions.push({ title: clean(title), href, image, endsOn });
      if (promotions.length === 3) break;
    }
  }
  return promotions;
}

async function getMuradPromotion(): Promise<DeveloperPromotion | null> {
  const html = await readPage(murad);
  const articles = [...html.matchAll(/<a\s+href="([^"]+)"\s+class="news-item__link"/gi)]
    .map((match) => approvedUrl(match[1], murad, ["mbc.uz"]))
    .filter((href): href is string => Boolean(href && /(?:akci|skid|promo|podark|predlozhen|bonus)/i.test(new URL(href).pathname)))
    .slice(0, 6);
  const results = await Promise.allSettled(articles.map(async (href) => {
    const article = await readPage(href);
    const title = clean(article.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
    const rawImage = article.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
    const image = rawImage && approvedUrl(rawImage, href, ["mbc.uz"]);
    const endsOn = endDate(clean(article.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")));
    return title && image && endsOn ? { title, href, image, endsOn } : null;
  }));
  for (const result of results) if (result.status === "fulfilled" && result.value) return result.value;
  return null;
}

export async function getDeveloperPromotions() {
  const [left, right] = await Promise.allSettled([getNrgPromotions(), getMuradPromotion()]);
  const nrgOffers = left.status === "fulfilled" ? left.value : [];
  return {
    left: nrgOffers[0] ?? null,
    leftExtra: nrgOffers[1] ?? null,
    rightFallback: nrgOffers[2] ?? null,
    right: right.status === "fulfilled" ? right.value : null,
  };
}
