// Parse the public news lists, which contain more stories than the general RSS feeds.
const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

function timestamp(day, month, year, hour, minute) {
  const monthNumber = typeof month === "number" ? month : months.indexOf(month.toLowerCase()) + 1;
  if (monthNumber < 1 || monthNumber > 12) return NaN;
  return Date.parse(`${year}-${String(monthNumber).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:00`);
}

export function parseSpot(html) {
  const items = [];
  for (const card of html.split('<div class="contentBox">').slice(1)) {
    const date = card.match(/<div class="itemData">\s*<span>(\d{1,2})\s+([а-яё]+)\s+(\d{4}),\s*(\d{1,2}):(\d{2})/i);
    const entry = card.match(/<h2 class="itemTitle">\s*<a href="(\/ru\/\d{4}\/\d{2}\/\d{2}\/[^"?#]+)">([\s\S]*?)<\/a>/i);
    if (!date || !entry) continue;
    const publishedAt = timestamp(date[1], date[2], date[3], date[4], date[5]);
    if (Number.isFinite(publishedAt)) items.push({ title: entry[2], url: "https://www.spot.uz" + entry[1], publishedAt });
  }
  return items;
}

export function parseKun(html) {
  const items = [];
  for (const [, path, card] of html.matchAll(/<a\b[^>]*href="(\/ru\/news\/\d{4}\/\d{2}\/\d{2}\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const title = card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
    const date = card.match(/<span>(\d{1,2}):(\d{2})\s*\/\s*(\d{1,2})\.(\d{2})\.(\d{4})<\/span>/i);
    if (!title || !date) continue;
    const publishedAt = timestamp(date[3], Number(date[4]), date[5], date[1], date[2]);
    if (Number.isFinite(publishedAt)) items.push({ title, url: "https://kun.uz" + path, publishedAt });
  }
  return items;
}
