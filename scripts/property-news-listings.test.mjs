import test from "node:test";
import assert from "node:assert/strict";
import { parseSpot, parseKun } from "../site/app/lib/property-news-listings.mjs";

test("reads Spot's real estate cards and local publication time", () => {
  const html = '<div class="contentBox"><div class="itemData"><span>16 декабря 2026, 12:30 <a>Недвижимость</a></span></div><h2 class="itemTitle"><a href="/ru/2026/12/16/chirchiq-skyscrapers/">Здания у Чирчика</a></h2></div>';
  assert.deepEqual(parseSpot(html), [{title: "Здания у Чирчика", url: "https://www.spot.uz/ru/2026/12/16/chirchiq-skyscrapers/", publishedAt: Date.parse("2026-12-16T12:30:00+05:00")}]);
});

test("reads Kun's list once even when responsive markup repeats headings", () => {
  const html = '<a href="/ru/news/2026/12/17/chirchik-65199"><h3>По берегам Чирчика</h3><span>09:57 / 17.12.2026</span><h3>По берегам Чирчика</h3></a>';
  assert.deepEqual(parseKun(html), [{title: "По берегам Чирчика", url: "https://kun.uz/ru/news/2026/12/17/chirchik-65199", publishedAt: Date.parse("2026-12-17T09:57:00+05:00")}]);
});
