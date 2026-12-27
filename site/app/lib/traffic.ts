export const INTERNAL_KEY = "aga_internal_device";
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|vercel|preview|monitor|facebookexternalhit/i;

const PUBLIC_HOSTS = new Set(["agaestate.uz", "www.agaestate.uz"]);

/** Свои устройства и роботов не считаем ни в нашем журнале, ни в Google, ни в Метрике. */
export function skipTraffic() {
  try {
    if (!PUBLIC_HOSTS.has(location.hostname)) return true; // предпросмотр Vercel и разработка
    if (navigator.webdriver || BOT.test(navigator.userAgent)) return true;
    return localStorage.getItem(INTERNAL_KEY) === "1";
  } catch {
    return false;
  }
}

export type VisitRow = {
  started_at: string; last_seen_at: string; duration_seconds: number;
  entry_path: string; current_path: string; referrer_host: string | null; page_views: number;
};

/** Только оценка: робот обычно открывает одну страницу и сразу уходит, но так может сделать и человек. */
export const engaged = (visit: Pick<VisitRow, "duration_seconds" | "page_views">) => visit.duration_seconds >= 5 || visit.page_views > 1;

const tashkentDay = (value: string | number) => new Date(new Date(value).getTime() + 5 * 3_600_000).toISOString().slice(0, 10);

export function sourceName(host: string | null) {
  if (!host) return "Прямой переход";
  if (/(^|\.)agaestate\.uz$/.test(host)) return "Прямой переход";
  if (/(^|\.)google\./.test(host)) return "Google";
  if (/(^|\.)(yandex|ya)\./.test(host)) return "Яндекс";
  if (/(^|\.)bing\.com$/.test(host)) return "Bing";
  if (/(^|\.)instagram\.com$/.test(host)) return "Instagram";
  if (/(^|\.)facebook\.com$|(^|\.)fb\.com$/.test(host)) return "Facebook";
  if (/(^|\.)t\.me$|telegram/.test(host)) return "Telegram";
  if (/chatgpt|openai|perplexity|gemini|claude\.ai/.test(host)) return "ИИ-поиск";
  return host;
}

export function trafficSummary(rows: VisitRow[], now = Date.now()) {
  const active = rows.filter(engaged);
  const top = (values: string[]) => Object.entries(values.reduce<Record<string, number>>((all, value) => ({ ...all, [value]: (all[value] ?? 0) + 1 }), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 10);
  const today = tashkentDay(now);
  const period = (days: number) => {
    const since = new Date(new Date(today).getTime() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    return { days, active: active.filter((row) => tashkentDay(row.started_at) >= since).length, all: rows.filter((row) => tashkentDay(row.started_at) >= since).length };
  };
  const days = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(new Date(today).getTime() - (13 - index) * 86_400_000).toISOString().slice(0, 10);
    return { day, active: active.filter((row) => tashkentDay(row.started_at) === day).length };
  });
  const recent = active.filter((row) => now - new Date(row.started_at).getTime() < 30 * 86_400_000);
  return {
    online: active.filter((row) => now - new Date(row.last_seen_at).getTime() < 2 * 60_000).length,
    periods: [1, 7, 30, 90].map(period), days,
    sources: top(recent.map((row) => sourceName(row.referrer_host))),
    listings: top(recent.flatMap((row) => [...new Set([row.entry_path, row.current_path])]).filter((path) => path.startsWith("/property/"))),
  };
}
