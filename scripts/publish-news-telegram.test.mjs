import test from "node:test";
import assert from "node:assert/strict";
import { selectNews, messageFor } from "./publish-news-telegram.mjs";

const story = { id: "news-0123456789abcdef", title: "Ипотека", date: "2026-12-16", source: { name: "UzDaily", url: "https://uzdaily.uz/ru/example/" } };
const now = new Date("2026-12-16T12:00:00Z");
test("selects fresh stories and skips repeats and the destination channel", () => {
  const channel = { ...story, id: "news-1111111111111111", source: { name: "Telegram", url: "https://t.me/orient_luxury_uz/123" } };
  assert.deepEqual(selectNews([story, channel, { ...story, id: "news-2222222222222222", date: "2026-12-01" }], now, new Set()), [story]);
  assert.deepEqual(selectNews([story], now, new Set([story.id])), []);
});
test("links to the same story on the website", () => {
  assert.match(messageFor(story), /https:\/\/www\.agaestate\.uz\/news\/news-0123456789abcdef/);
});

test("recovers a missed story within 48 hours", () => {
  const recent = { ...story, publishedAt: "2026-12-14T18:00:00Z" };
  assert.deepEqual(selectNews([recent], now, new Set()), [recent]);
});
