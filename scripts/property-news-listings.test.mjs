import test from "node:test";
import assert from "node:assert/strict";
import { parseSpot, parseKun, isCityNews } from "../site/app/lib/property-news-listings.mjs";

test("reads Spot's real estate cards and local publication time", () => {
  const html = '<div class="contentBox"><div class="itemData"><span>16 декабря 2026, 12:30 <a>Недвижимость</a></span></div><h2 class="itemTitle"><a href="/ru/2026/12/16/chirchiq-skyscrapers/">Здания у Чирчика</a></h2></div>';
  assert.deepEqual(parseSpot(html), [{title: "Здания у Чирчика", url: "https://www.spot.uz/ru/2026/12/16/chirchiq-skyscrapers/", publishedAt: Date.parse("2026-12-16T12:30:00+05:00")}]);
});

test("reads Kun's list once even when responsive markup repeats headings", () => {
  const html = '<a href="/ru/news/2026/12/17/chirchik-65199"><h3>По берегам Чирчика</h3><span>09:57 / 17.12.2026</span><h3>По берегам Чирчика</h3></a>';
  assert.deepEqual(parseKun(html), [{title: "По берегам Чирчика", url: "https://kun.uz/ru/news/2026/12/17/chirchik-65199", publishedAt: Date.parse("2026-12-17T09:57:00+05:00")}]);
});

test("keeps Tashkent city news and drops incidents and finance quarters", () => {
  assert.ok(isCityNews("Старые названия Ташкента, которые до сих пор живут в нашей памяти"));
  assert.ok(isCityNews("В Ташкенте переименуют три улицы"));
  assert.ok(isCityNews("Новую станцию метро откроют в Ташкенте"));
  assert.ok(isCityNews("Историческое здание отреставрируют", "Работы начались в Ташкенте"));
  assert.ok(!isCityNews("В Ташкенте на улице Навои произошло ДТП"));
  assert.ok(!isCityNews("Инфляция в Ташкенте за третий квартал"));
  assert.ok(!isCityNews("В Самарканде благоустроят набережную"));
  assert.ok(!isCityNews("Метро Ташкента на каникулах переходит на субботний график"));
  assert.ok(!isCityNews("Метро Ташкента с 28 декабря будет работать по новому графику, в новогоднюю ночь — до 01:00"));
  assert.ok(!isCityNews("В метро Ташкента подорожает проезд"));
  assert.ok(isCityNews("В Ташкенте построят новую станцию метро в Сергели"));
});
