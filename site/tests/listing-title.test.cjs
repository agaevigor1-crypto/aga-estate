const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { listingDisplayTitle } = require("../app/lib/listing-display.ts");
const base = { district: "Мирзо-Улугбекский", rooms: 2, dealType: "rent", propertyType: "apartment" };

test("пустой заголовок заменяется данными объявления", () => {
  assert.equal(listingDisplayTitle({ ...base, title: "ВТОРИЧКА" }), "Аренда: 2-комнатная квартира · Мирзо-Улугбекский");
  assert.equal(listingDisplayTitle({ ...base, title: "🔥 Срочно продаётся квартира!", dealType: "sale", rooms: 0 }), "Продажа: квартира · Мирзо-Улугбекский");
  assert.equal(listingDisplayTitle({ ...base, title: "Продаётся", dealType: "sale", propertyType: "houses" }), "Продажа: дом или участок · Мирзо-Улугбекский");
});

test("содержательный заголовок не меняется", () => {
  for (const title of ["Продаётся 2-комнатная квартира, Юнусабад 6", "Сдаётся в аренду отличная квартира!", "Новостройка Boulevard", "Yangi uy sotiladi", "3/2/4"])
    assert.equal(listingDisplayTitle({ ...base, title, district: "" }), title);
  assert.equal(listingDisplayTitle({ title: "ВТОРИЧКА" }), "ВТОРИЧКА");
});
