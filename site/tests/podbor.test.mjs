import test from "node:test";
import assert from "node:assert/strict";
import { alertText, startCode, usableSearches } from "../app/lib/podbor-core.mjs";

test("start code is accepted only in the expected form", () => {
  const code = "a".repeat(32);
  assert.equal(startCode("/start " + code), code);
  assert.equal(startCode("/start"), null);
  assert.equal(startCode("/start abc"), null);
});

test("new year collections are not mailed", () => {
  assert.deepEqual(usableSearches(["category=sale", "newYear=1&category=sale", ""]), ["category=sale"]);
});

test("message links to the site and never carries the seller phone", () => {
  const text = alertText({ id: "x1", title: "Квартира", rooms: 2, area: 50, floor: 3, totalFloors: 9, district: "Юнусабад", price: 68000, currency: "USD", sellerPhone: "+998901112233" });
  assert.match(text, /agaestate\.uz\/property\/x1/);
  assert.doesNotMatch(text, /998901112233/);
});

test("a phone written inside the title is removed, the link stays", () => {
  const text = alertText({ id: "12345678-1234-1234-1234-123456789012", title: "Квартира +998 90 111 22 33", rooms: 2, area: 50, floor: 3, totalFloors: 9, district: "Юнусабад", price: 68000, currency: "USD" });
  assert.doesNotMatch(text, /111 22 33/);
  assert.match(text, /property\/12345678-1234-1234-1234-123456789012/);
});

test("the phone is removed in every spelling, price and area stay", () => {
  const item = { id: "1", rooms: 2, area: 50, floor: 1, totalFloors: 4, district: "Юнусабад", price: 950000000, currency: "UZS" };
  for (const phone of ["+998901112233", "998901112233", "+998 (90) 111-22-33", "901112233", "90.111.22.33", "8 90 111 22 33", "+7 916 123-45-67"]) {
    const lines = alertText({ ...item, title: "Квартира " + phone }).split("\n");
    assert.equal(lines[1], "Квартира", phone);
    assert.equal(lines[2], "2-комн., 50 м², этаж 1/4");
    assert.match(lines[4], /^Цена: 950\s000\s000 UZS$/);
  }
});
