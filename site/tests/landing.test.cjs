const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { landings, landingStats, landingCatalogHref, landingIndexed, landingBySlug } = require("../app/lib/landing.ts");
const { readFilters } = require("../app/catalog/filters.ts");
const flat = (extra = {}) => ({ dealType: "sale", propertyType: "apartment", rooms: 2, area: 50, price: 60000, currency: "USD", district: "Юнусабадский район", ...extra });

test("адреса, заголовки и описания уникальны и помещаются в выдачу", () => {
  for (const key of ["slug", "title", "h1", "description"]) assert.equal(new Set(landings.map(item => item[key])).size, landings.length, key);
  for (const { slug, title, description } of landings) {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(title.length <= 55, title);
    assert.ok(description.length >= 90 && description.length <= 165, slug + " " + description.length);
  }
});
test("ссылка на каталог открывает тот же отбор", () => {
  for (const landing of landings) {
    const filters = readFilters(new URLSearchParams(landingCatalogHref(landing).split("?")[1]));
    assert.equal(filters.deal, landing.deal);
    assert.equal(filters.region, "tashkent-city");
    assert.deepEqual([...filters.types].sort(), [...landing.types].sort());
    assert.equal(filters.rooms, landing.rooms ? String(landing.rooms) : "");
  }
});
test("цены считаются по медиане, ошибки и валюта в сумах не искажают их", () => {
  const list = [flat(), flat({ price: 70000 }), flat({ price: 80000 }), flat({ price: 10 }), flat({ currency: "UZS", price: 7e8 }), flat({ dealType: "rent", price: 500 })];
  const stats = landingStats(list, landingBySlug("kvartiry"));
  assert.equal(stats.count, 5);
  assert.equal(stats.from, 60000);
  assert.deepEqual(stats.byDistrict, [{ name: "Юнусабадский", count: 3, middle: 1400 }]);
  assert.deepEqual(stats.byRooms, [{ name: "2-комнатные", count: 3, middle: 1400 }]);
  assert.deepEqual(landingStats(list.slice(0, 2), landingBySlug("kvartiry")).byRooms, []);
});
test("почти пустая страница не идёт в поиск", () => {
  assert.equal(landingIndexed(landingBySlug("kvartiry"), 2), false);
  assert.equal(landingIndexed(landingBySlug("kvartiry"), 3), true);
  assert.equal(landingIndexed(landingBySlug("kvartiry-v-ipoteku"), 0), true);
});
test("областные объявления не попадают в цены и счётчики Ташкента", () => {
  const city = [flat(), flat({ price: 70000 }), flat({ price: 80000 })];
  const region = ["Чирчик", "Ангрен", "Ташкентская область"].map(district => flat({ district, price: 6000 }));
  for (const landing of landings) {
    const extra = { dealType: landing.deal, propertyType: landing.types[0], rooms: landing.rooms ?? 2 };
    const only = list => landingStats(list.map(item => ({ ...item, ...extra })), landing);
    assert.deepEqual(only([...city, ...region]), only(city), landing.slug);
    assert.equal(only(region).count, 0, landing.slug);
  }
});
test("новостройки не получают отдельной страницы", () => {
  assert.equal(landingBySlug("novostroyki"), undefined);
});
