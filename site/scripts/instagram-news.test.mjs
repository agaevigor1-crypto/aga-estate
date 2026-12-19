import test from "node:test";
import assert from "node:assert/strict";
import { prepareNews, isAutoEligible, uploadOutcome, wrapCardText } from "../app/lib/instagram-news-content.mjs";

const now = new Date("2026-12-18T10:00:00Z");
const story = { id: "news-0123456789abcdef", title: "Рынок квартир в Ташкенте",
  publishedAt: "2026-12-18T08:00:00Z", source: { name: "UzDaily", url: "https://uzdaily.uz/ru/example/" } };

test("prepares source-attributed copy without inventing a summary", () => {
  const draft = prepareNews(story, now);
  assert.equal(draft.title, story.title);
  assert.match(draft.caption, /Источник: UzDaily/);
  assert.equal(draft.published_at, story.publishedAt.replace("Z", ".000Z"));
});
test("rejects old, future and invalid stories", () => {
  for (const item of [
    { ...story, id: "bad" },
    { ...story, publishedAt: "2026-12-15T08:00:00Z" },
    { ...story, publishedAt: "2026-12-19T08:00:00Z" },
    { ...story, source: { name: "Bad", url: "javascript:alert(1)" } },
  ]) assert.equal(prepareNews(item, now), null);
});
test("accepts original Telegram channel stories for Instagram", () => {
  const draft = prepareNews({ ...story, source: { name: "Telegram", url: "https://t.me/orient_luxury_uz/123" } }, now);
  assert.equal(draft.source_url, "https://t.me/orient_luxury_uz/123");
});
test("auto mode only publishes stories since activation", () => {
  const draft = prepareNews(story, now);
  assert.equal(isAutoEligible(draft, "manual", "2026-12-18T07:00:00Z"), false);
  assert.equal(isAutoEligible(draft, "auto", "2026-12-18T09:00:00Z"), false);
  assert.equal(isAutoEligible(draft, "auto", "2026-12-18T07:00:00Z"), true);
  assert.equal(isAutoEligible(draft, "auto", null), false);
});
test("only a confirmed Instagram result counts as published", () => {
  assert.deepEqual(uploadOutcome({ status: "completed", results: [{ platform: "instagram", success: true, post_url: "https://www.instagram.com/p/test/" }] }),
    { status: "published", url: "https://www.instagram.com/p/test/" });
  assert.equal(uploadOutcome({ status: "completed", results: [{ platform: "instagram", success: false }] }).status, "uncertain");
  assert.equal(uploadOutcome({ status: "processing", results: [{ platform: "instagram", success: true }] }).status, "processing");
  assert.equal(uploadOutcome({ status: "completed", results: { instagram: { success: true, url: "javascript:bad" } } }).url, null);
  assert.equal(uploadOutcome({ status: "processing", results: [] }).status, "processing");
});
test("card text is bounded and wraps long words", () => {
  const lines = wrapCardText("оченьдлинноеслово и ещё несколько слов для карточки", 8, 3);
  assert.equal(lines.length, 3);
  assert.ok(lines.every(line => line.length <= 8));
  assert.ok(lines.at(-1).endsWith("…"));
});

test("caption footer survives edits, legacy drafts and the Instagram length limit", async () => {
  const { newsCaption } = await import("../app/lib/instagram-news-content.mjs");
  const id = "news-0123456789abcdef";
  const source = "https://example.org/article?id=55";
  const caption = newsCaption(id, "Новость\n\nПодробнее — на сайте A.G.A. Estate, раздел «Новости».", source);
  assert.equal(newsCaption(id, caption, source), caption);
  assert.ok(!caption.includes("раздел"));
  const long = newsCaption(id, "🌐".repeat(1100), source);
  assert.ok(long.length <= 2200 && long.endsWith("https://t.me/orient_luxury_uz"));
  assert.equal(long, newsCaption(id, long, source));
  assert.ok(long.includes("Оригинал статьи: " + source));
  assert.throws(() => newsCaption(id, caption, "javascript:void(0)"));
});
