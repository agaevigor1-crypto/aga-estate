const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { offersRent, resolveDealType } = require("../app/lib/deal-type.ts");

test("a tenant mentioned in a sale does not turn it into a rental", () => {
  for (const text of ["Предлагаем 1-комнатную квартиру. Есть арендатор.", "EGASIDAN SOTILADI! Есть арендатор",
    "Продаётся квартира, раньше сдавалась в аренду", "Дом сдаётся в эксплуатацию", "Арендный бизнес, доход 8%"]) assert.equal(offersRent(text), false, text);
  for (const text of ["Сдаётся 2-комнатная квартира", "Аренда квартиры, Чиланзар", "Квартира в аренду", "Kvartira ijaraga beriladi", "Сдам посуточно"]) assert.equal(offersRent(text), true, text);
});

test("homes at a sale price never appear among rentals", () => {
  for (const price of [68000, 75000, 95000, 126000]) assert.equal(resolveDealType("rent", price, "USD", "apartment"), "sale");
  assert.equal(resolveDealType("rent", 650, "USD", "apartment"), "rent");
  assert.equal(resolveDealType("rent", 6000000, "UZS", "apartment"), "rent");
  assert.equal(resolveDealType("rent", 15000, "USD", "commercial"), "rent");
  assert.equal(resolveDealType("sale", 500, "USD", "apartment"), "sale");
});
