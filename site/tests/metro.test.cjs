const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { findMetro, metroStations, metroIds } = require("../app/lib/metro.ts");
const { matchesFilters, readFilters, catalogQuery } = require("../app/catalog/filters.ts");

test("станция находится в разных написаниях", () => {
  for (const [text, id] of [["у метро Новза", "novza"], ["м. Минор, 5 минут", "minor"], ["Ориентир: станция метро «Янгиабад»", "yangiobod"],
    ["Метро Буюк Ипак Йули", "buyuk-ipak-yuli"], ["Айбек метро", "oybek"], ["Novza metrosi yonida", "novza"], ["ст. м. Ойбек", "oybek"]])
    assert.deepEqual(findMetro(text), [id], text);
  assert.deepEqual(findMetro("метро Минор и Бодомзор").sort(), ["bodomzor", "minor"]);
});

test("район, квартал и квадратные метры не считаются станцией", () => {
  for (const text of ["Чиланзар 5 квартал", "метро рядом, Чиланзарский район", "Метро, Чиланзар 9", "54 кв. м. Юнусабад", "Юнусабад, 45 м. Минор рядом нет", "Сергелийский район"])
    assert.deepEqual(findMetro(text), [], text);
});

test("каждое название станции распознаётся", () => {
  for (const [id, ru, latin] of metroStations) {
    const name = ru.replace(/ \(.*\)/, "");
    assert.ok(findMetro("метро " + name).includes(id), name);
    assert.ok(findMetro("metro " + latin).includes(id), latin);
  }
  assert.equal(new Set(metroIds).size, metroIds.length);
});

test("фильтр каталога по метро", () => {
  const property = landmark => ({ title: "2-комнатная", landmark, address: "", description: "", district: "", currency: "USD", price: 60000,
    area: 50, floor: 2, totalFloors: 5, rooms: 2, renovation: "", dealType: "sale", propertyType: "apartment" });
  const pick = metro => readFilters(new URLSearchParams({ metro }));
  assert.equal(matchesFilters(property("метро Новза"), pick("novza")), true);
  assert.equal(matchesFilters(property("метро Новза"), pick("minor")), false);
  assert.equal(matchesFilters(property("метро Новза"), pick("any")), true);
  assert.equal(matchesFilters(property("базар"), pick("any")), false);
  assert.equal(pick("выдумка").metro, "");
  assert.equal(catalogQuery(new URLSearchParams("metro=novza&x=1")), "metro=novza");
});
