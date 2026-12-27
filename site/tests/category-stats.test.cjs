const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { countCategories } = require("../app/lib/category-stats.ts");

const row = (category, deal_type = "sale", price = 60000) => ({ category, deal_type, price, currency: "USD" });

test("каждое объявление попадает ровно в одну категорию, как в каталоге", () => {
  const rows = [row("sale"), row("rent", "rent", 500), row(null), row("newbuild"), row("house"), row("houses"),
    row("commercial", "rent", 15000), row("rent", "rent", 95000)];
  const counts = countCategories(rows);
  const pick = (type) => { const { sale, rent } = counts.find((item) => item.type === type); return [sale, rent]; };
  assert.deepEqual(pick("apartment"), [3, 1]);
  assert.deepEqual(pick("newbuild"), [1, 0]);
  assert.deepEqual(pick("houses"), [2, 0]);
  assert.deepEqual(pick("commercial"), [0, 1]);
  assert.equal(counts.reduce((sum, item) => sum + item.sale + item.rent, 0), rows.length);
});

test("пустой сайт показывает нули", () => {
  assert.ok(countCategories([]).every((item) => item.sale === 0 && item.rent === 0));
});
