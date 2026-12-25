export function prepareNews(story, now = new Date()) {
  if (!story || !/^news-[a-f0-9]{16}$/.test(story.id ?? "") ||
      typeof story.title !== "string" || !story.title.trim() ||
      typeof story.source?.name !== "string" || !story.source.name.trim()) return null;
  let source;
  try { source = new URL(story.source.url); } catch { return null; }
  if (source.protocol !== "https:" || source.username || source.password) return null;
  const timestamp = Date.parse(story.publishedAt ?? (story.date + "T00:00:00+05:00"));
  if (!Number.isFinite(timestamp) || timestamp > now.getTime() || now.getTime() - timestamp > 48 * 3600000) return null;
  const clean = value => value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const title = clean(story.title).slice(0, 220);
  const name = clean(story.source.name).slice(0, 100);
  if (!title || !name) return null;
  const summary = typeof story.summary === "string" ? clean(story.summary).slice(0, 700) : "";
  const caption = [title, summary, "Источник: " + name, "Подробнее — на сайте A.G.A. Estate, раздел «Новости»."].filter(Boolean).join("\n\n");
  return { id: story.id, title, caption, source_name: name, source_url: source.href,
    published_at: new Date(timestamp).toISOString() };
}

export function isAutoEligible(draft, mode, since) {
  return mode === "auto" && typeof since === "string" &&
    Number.isFinite(Date.parse(since)) && Date.parse(draft.published_at) >= Date.parse(since);
}

export function uploadOutcome(payload) {
  const results = payload?.results;
  const instagram = Array.isArray(results) ? results.find(item => item?.platform === "instagram") : results?.instagram;
  if (payload?.status === "completed" && instagram?.success === true) {
    const url = instagram.post_url ?? instagram.url;
    return { status: "published", url: typeof url === "string" && /^https:\/\/(?:www\.)?instagram\.com\//i.test(url) ? url : null };
  }
  if (payload?.status === "completed" || payload?.status === "failed" || payload?.status === "retryable") {
    return { status: "uncertain", url: null };
  }
  return { status: "processing", url: null };
}

export function wrapCardText(value, width = 26, maxLines = 7) {
  const words = value.trim().split(/\s+/).flatMap(word => word.match(new RegExp(".{1," + width + "}", "gu")) ?? []);
  const lines = [];
  for (const word of words) {
    if (!lines.length || (lines.at(-1) + " " + word).length > width) lines.push(word);
    else lines[lines.length - 1] += " " + word;
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, width - 1) + "…";
  }
  return lines;
}

export const newsSite = "https://agaestate.uz";
export const newsTelegram = "https://t.me/orient_luxury_uz";

// Instagram shows about 125 characters before «ещё», and links in captions are not clickable.
// So the first line tells the guest where the working link is.
export const profileLine = "🔗 Читать новость: ссылка в шапке профиля";
export const commentLine = "💬 Напишите «НОВОСТЬ» в комментариях — пришлём ссылку в личные сообщения";
export const commentKeywords = ["новость", "yangilik", "news"];
// Automatic messages to commenters start only after the owner's approval and a check on one post.
export const commentLinksEnabled = false;

// Apply at delivery too, including previously saved and manually edited drafts.
export function newsCaption(id, caption, sourceUrl) {
  if (!/^news-[a-f0-9]{16}$/.test(id)) throw new Error("Invalid news ID");
  const source = new URL(sourceUrl);
  if (source.protocol !== "https:" || source.username || source.password) throw new Error("Invalid article URL");
  const footer = [
    "Оригинал статьи: " + source.href,
    "Читать на сайте: " + newsSite + "/news/" + id,
    "🌐 Наш сайт: " + newsSite,
    "📲 Наш Telegram: " + newsTelegram,
  ].join("\n");
  const body = caption.split(/\r?\n/).filter(line => {
    const text = line.trim();
    if (/^Оригинал статьи: https:\/\/\S+$/.test(text)) return false;
    return text !== "Подробнее — на сайте A.G.A. Estate, раздел «Новости»." &&
      !/^(?:Подробнее|Читать на сайте): https:\/\/agaestate\.uz\/news[#/]news-[a-f0-9]{16}$/.test(text) &&
      text !== profileLine && text !== commentLine &&
      text !== "🌐 Наш сайт: " + newsSite && text !== "📲 Наш Telegram: " + newsTelegram;
  }).join("\n").trim();
  const lead = caption.split(/\r?\n/).some(line => line.trim() === commentLine) ? commentLine : profileLine;
  const limit = 2200 - footer.length - lead.length - 4;
  if (limit < 1) throw new Error("Article URL exceeds Instagram caption limit");
  const shortened = body.length > limit
    ? body.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, "").trimEnd() + "…"
    : body;
  return [lead, shortened, footer].filter(Boolean).join("\n\n");
}
