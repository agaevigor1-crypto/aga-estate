const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { cleanComplex, cleanTitle, isNewBuilding, listingComplex, resultingRooms } = require("../app/lib/listing-rules.ts");
const { findDistrict } = require("../app/lib/quick-fill.ts");

// Every case below was found on the live site on 24 December 2026.
test("leftovers of the old import are removed from complex names and titles", () => {
  const names = { "Riverside!Расположение: Мирзо-Улугбекский": "Riverside", "Меридиан 4 этаж": "Меридиан", "Grand City!": "Grand City",
    "«Yunusabad residence”": "Yunusabad residence", "CRYSTAL residence ": "CRYSTAL residence", "NEO HOUSE": "NEO HOUSE", "High Town City": "High Town City" };
  for (const [dirty, clean] of Object.entries(names)) assert.equal(cleanComplex(dirty), clean);
  assert.equal(cleanTitle("Срочно · ЖК Riverside!Расположение: Мирзо-Улугбекский · 1/3/9 · 28 м²", "Riverside!Расположение: Мирзо-Улугбекский"), "Срочно · ЖК Riverside · 1/3/9 · 28 м²");
  assert.equal(cleanTitle("Квартира на Чиланзаре", null), "Квартира на Чиланзаре");
});

test("a flat for sale in a named complex is a new building, a landmark is not a complex", () => {
  assert.equal(listingComplex(null, "КВАРТИРА С РЕМОНТОМ В ЖК ELITE GABUS — ЦЕНТР ТАШКЕНТА"), "ELITE GABUS");
  assert.equal(listingComplex(null, "Напротив ЖК High Town, новостройка рядом"), "");
  assert.equal(isNewBuilding("TIARA", "sale"), true);
  assert.equal(isNewBuilding("TIARA", "rent"), false);
  assert.equal(isNewBuilding("", "sale"), false);
});

test("rebuilt flats count the resulting rooms", () => {
  assert.equal(resultingRooms(1, "42 m², 2 xonali qilib qayta rejalashtirilgan kvartira"), 2);
  assert.equal(resultingRooms(3, "Квартира на Юнусабаде 3х в 4х/5/9"), 4);
  assert.equal(resultingRooms(2, "Продам квартиру 1 в 2 метро Дустлик"), 2);
  assert.equal(resultingRooms(2, "Метро в 5 минутах, 2 в 10 минутах"), 2);
  assert.equal(resultingRooms(0, "2 xonali qilib"), 0);
});

test("a missing district is taken only from an unambiguous text", () => {
  assert.equal(findDistrict("Продаётся на Юнусабаде на 2ом квартале"), "Юнусабадский");
  assert.equal(findDistrict("ориентир — ТЦ Некст"), undefined);
});
