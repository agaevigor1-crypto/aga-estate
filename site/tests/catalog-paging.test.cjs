const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { narrowQuery, scanPage, placeCondition } = require("../app/lib/catalog-query.ts");
const { catalogQuery, matchesFilters, readFilters } = require("../app/catalog/filters.ts");
const { priceSummary } = require("../app/lib/price-trend.ts");
const { resolveDealType } = require("../app/lib/deal-type.ts");
const { storedLabel } = require("../app/lib/location.ts");

const pick = (row, column) => column.split(/->>?/).reduce((value, key) => value?.[key], row);
const compare = {
  eq: (a, b) => a != null && String(a) === String(b), neq: (a, b) => a != null && String(a) !== String(b),
  gte: (a, b) => a != null && a >= Number(b), is: a => a == null,
  ilike: (a, b) => a != null && a.toLowerCase().includes(b.replaceAll("%", "").toLowerCase()),
};
// Повторяет правила PostgREST: сравнение с null никогда не проходит.
class Query {
  constructor(rows) { this.rows = rows; }
  where(test) { return new Query(this.rows.filter(test)); }
  eq(c, v) { return this.where(r => compare.eq(pick(r, c), v)); }
  gte(c, v) { return this.where(r => pick(r, c) != null && pick(r, c) >= v); }
  lte(c, v) { return this.where(r => pick(r, c) != null && pick(r, c) <= v); }
  in(c, v) { return this.where(r => v.includes(pick(r, c))); }
  or(text) {
    const parts = text.split(",").map(part => part.match(/^(.+?)\.(eq|neq|gte|is|ilike)\.(.*)$/).slice(1));
    return this.where(r => parts.some(([c, op, v]) => compare[op](pick(r, c), v)));
  }
}
const property = row => {
  const propertyType = ["commercial", "newbuild"].includes(row.category) ? row.category : ["house", "houses"].includes(row.category) ? "houses" : "apartment";
  return { ...row, propertyType, dealType: resolveDealType(row.deal_type, Number(row.price ?? 0), row.currency, propertyType),
    district: storedLabel(row.district ?? "", row.features?.smart_location), complex: "", title: "", description: "", address: "", landmark: "", layout: "",
    rooms: row.rooms ?? 0, area: row.area ?? 0, floor: row.floor ?? 0, totalFloors: row.total_floors ?? 0, price: row.price ?? 0,
    currency: row.currency ?? "USD", renovation: "" };
};
const values = {
  category: ["apartment", "newbuild", "house", "houses", "commercial"], deal_type: ["sale", "rent", null],
  district: ["Мирзо-Улугбекский", "мирзо-улугбекский  район", "Mirzo Ulug‘bek", "Mirzo-Ulugbek", "Чиланзарский", "Чирчик", "Yangiyo'l", "Янгиюль", "", null],
  rooms: [null, 1, 2, 5, 7], area: [null, 40, 80], floor: [null, 1, 9], total_floors: [null, 4, 16],
  price: [null, 500, 9999, 10000, 70000], currency: ["USD", null, "UZS"],
  features: [null, {}, { smart_location: { region: "tashkent-city", city: "", district: "mirzo-ulugbekskiy" } }, { smart_location: { region: "tashkent-region", city: "chirchiq", district: "" } }],
};
let seed = 7;
const random = list => list[(seed = (seed * 48271) % 2147483647) % list.length];
const rows = Array.from({ length: 4000 }, (_, i) => ({ id: String(i), ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, random(v)])) }));

test("отбор в базе не теряет ни одного подходящего объявления", () => {
  for (const search of ["category=sale", "category=rent", "category=newbuild", "category=houses", "category=commercial", "rooms=2", "rooms=5",
    "minPrice=0", "minPrice=9999&maxPrice=20000", "minArea=50", "maxArea=50", "maxFloor=3", "minFloors=5", "region=tashkent-region",
    "region=tashkent-city&district=mirzo-ulugbekskiy", "district=Мирзо-Улугбекский", "region=tashkent-region&city=chirchiq", "region=tashkent-region&city=yangiyol",
    "category=sale&rooms=2&minPrice=1000&district=mirzo-ulugbekskiy", "district=нет-такого"]) {
    const filters = readFilters(new URLSearchParams(search));
    const expected = rows.filter(row => matchesFilters(property(row), filters)).map(({ id }) => id);
    const actual = narrowQuery(new Query(rows), filters).rows.filter(row => matchesFilters(property(row), filters)).map(({ id }) => id);
    assert.deepEqual(actual, expected, search);
    if (search !== "district=нет-такого") assert.ok(expected.length > 0, search);
  }
  assert.ok(narrowQuery(new Query(rows), readFilters(new URLSearchParams("rooms=2"))).rows.length < rows.length / 2);
});

test("чужой текст в фильтре района не попадает в условие базы", () => {
  assert.equal(placeCondition({ city: "", district: "x),id.neq.(1" }), null);
  assert.equal(placeCondition({ city: "x,is_published.eq.false", district: "" }), null);
});

test("страницы вместе дают весь список без повторов и пропусков", async () => {
  for (const total of [0, 1, 24, 25, 48, 499, 500, 501, 1300]) for (const every of [1, 7, 90]) {
    const list = Array.from({ length: total }, (_, i) => ({ id: String(i) }));
    const read = async (from, to) => list.slice(from, to + 1);
    const matches = ({ id }) => Number(id) % every === 0;
    const got = [];
    let offset = 0, first, pages = 0;
    while (offset !== null) {
      const page = await scanPage(read, matches, { offset, batch: 500 });
      first ??= page;
      assert.ok(page.ids.length <= 24);
      got.push(...page.ids);
      offset = page.next;
      assert.ok(++pages < 100);
    }
    const expected = list.filter(matches).map(({ id }) => id);
    assert.deepEqual(got, expected, `${total}/${every}`);
    if (first.exact) assert.equal(first.count, expected.length);
    if (total < 500) assert.equal(first.exact, true);
  }
});

test("поиск редкого совпадения ограничен по числу запросов", async () => {
  let calls = 0;
  const page = await scanPage(async (from) => { calls++; return Array.from({ length: 500 }, (_, i) => ({ id: String(from + i) })); }, () => false);
  assert.equal(calls, 6);
  assert.deepEqual(page, { ids: [], next: 3000, count: 0, exact: false });
});

test("запрос каталога содержит только известные фильтры в одном порядке", () => {
  assert.equal(catalogQuery(new URLSearchParams("utm=1&rooms=2&category=sale&newYear=1&page=4")), "category=sale&rooms=2&newYear=1");
});

test("сводка цен считает только квартиры на продажу в долларах", () => {
  const flat = { dealType: "sale", propertyType: "apartment", currency: "USD", district: "Чиланзарский", complex: "Парк", area: 50, price: 50000, ageBand: "old" };
  const summary = priceSummary([flat, { ...flat, price: 60000 }, { ...flat, price: 70000 }, { ...flat, dealType: "rent", price: 500 }, { ...flat, currency: "UZS" }, { ...flat, district: "Мирабадский" }]);
  assert.deepEqual(summary.districts, { "Чиланзарский": { median: 1200, count: 3, trend: 0 } });
  assert.deepEqual(summary.complexes, [{ name: "Парк", median: 1100, count: 4 }]);
});
