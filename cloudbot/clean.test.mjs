import test from "node:test";
import assert from "node:assert/strict";
import { cleanListing, OWN_PHONE } from "./clean.mjs";

test("чужие номера, ники и ссылки убираются", () => {
  for (const phone of ["+998 90 123 45 67", "998901234567", "(90) 123-45-67", "90.123.45.67", "8 97 750 28 94"]) {
    const out = cleanListing(`2/4/9 Юнусабад\nТел: ${phone}\n@realtor_uz https://t.me/x`);
    assert.equal(out, `2/4/9 Юнусабад\n\n📞 ${OWN_PHONE}`, phone);
  }
});

test("цены и площадь не стираются", () => {
  const text = "Цена: 120 000 000 сум\n900000000 сум\n85 000 уе\n54 м², 3/4/9";
  assert.equal(cleanListing(text), `${text}\n\n📞 ${OWN_PHONE}`);
});
