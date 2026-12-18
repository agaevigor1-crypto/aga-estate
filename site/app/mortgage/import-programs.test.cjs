const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { unzipSync, strFromU8 } = require("fflate");

require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  module._compile(compiled, filename);
};

const { createMortgageTemplateXlsx, templateHeaders } = require("./import-programs.ts");

test("Excel template contains the required workbook and all import headers", () => {
  const files = unzipSync(createMortgageTemplateXlsx());
  for (const path of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels"]) {
    assert.ok(files[path], path);
  }
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  for (const header of templateHeaders) assert.ok(sheet.includes(`>${header}</t>`), header);
  assert.equal((sheet.match(/<row /g) || []).length, 1);
});
