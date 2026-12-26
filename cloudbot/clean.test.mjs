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

test("номера в любом написании, в том числе зарубежные", () => {
  for (const phone of ["+998901234567", "+998(90)1234567", "998 90 1234567", "901234567", "+7 916 123-45-67", "8(90)123-45-67"]) {
    assert.equal(cleanListing(`Квартира\n${phone}`), `Квартира\n\n📞 ${OWN_PHONE}`, phone);
  }
});

test("суммы рядом с ценой и валютой остаются", () => {
  for (const line of ["900000000 UZS", "Цена: 900000000", "900000000 y.e", "Narxi - 950000000", "$ 90000"]) {
    assert.equal(cleanListing(line), `${line}\n\n📞 ${OWN_PHONE}`, line);
  }
});

test("ссылки других площадок убираются", () => {
  assert.equal(cleanListing("Дом\ntelegram.me/abc\ninstagram.com/abc\nwa.me/998901234567"), `Дом\n\n📞 ${OWN_PHONE}`);
});

test("длинный текст режется с конца, начало и номер остаются", () => {
  const out = cleanListing("НАЧАЛО " + "х".repeat(2000));
  assert.ok(out.length <= 1024);
  assert.ok(out.startsWith("НАЧАЛО"));
  assert.ok(out.endsWith(OWN_PHONE));
});

test("пустой текст даёт только номер", () => {
  assert.equal(cleanListing(""), `📞 ${OWN_PHONE}`);
});
