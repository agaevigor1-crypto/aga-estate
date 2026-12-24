import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import vm from "node:vm";
const file = new URL("../app/guides/checklist-osmotra-kvartiry/inspection.ts", import.meta.url);
const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const api = {};
vm.runInNewContext(compiled.outputText, { exports: api });
const { sections, readReview, summarize, sources } = api;

for (const mode of ["ready", "build"]) {
  test(mode + " has unique identifiers, actionable checks and official sources", () => {
    const items = sections(mode).flatMap(group => group.items);
    assert.equal(items.length, new Set(items.map(item => item.id)).size);
    for (const item of items) {
      assert.ok(item.hint && item.question.endsWith("?"));
      for (const key of item.links ?? []) assert.match(sources[key][1], /^https:\/\/(my\.gov\.uz|(www\.)?lex\.uz|www\.spot\.uz)\//);
    }
    const links = items.flatMap(item => item.links ?? []);
    for (const key of mode === "ready" ? ["civil", "extract", "ban", "town", "escrow"] : ["equity", "project", "town"]) {
      assert.ok(links.includes(key));
    }
  });

  test(mode + " never hides one unresolved issue behind a full progress bar", () => {
    const draft = readReview(mode, null);
    const empty = summarize(mode, draft);
    assert.equal(empty.pending.length, empty.items.length);
    const id = mode === "build" ? "bank" : "owner";
    assert.ok(empty.critical.some(item => item.id === id));
    for (const item of empty.items) draft.marks[item.id] = "ok";
    assert.equal(summarize(mode, draft).critical.length, 0);
    draft.marks[id] = "ask";
    assert.equal(summarize(mode, draft).critical[0].id, id);
    draft.marks[id] = "risk";
    const result = summarize(mode, draft);
    assert.equal(result.pending.length, 0);
    assert.equal(result.risks[0].id, id);
    assert.equal(result.questions.length, 0);
  });
}

test("damaged or unrelated saved data cannot mark a different inspection as complete", () => {
  assert.equal(readReview("ready", "{").note, "");
  const raw = JSON.stringify({ marks: { owner: "ok", bank: "risk", price: "true" }, note: "x".repeat(2000) });
  assert.deepEqual(Object.keys(readReview("ready", raw).marks), ["owner"]);
  assert.deepEqual(Object.keys(readReview("build", raw).marks), ["bank"]);
  assert.equal(readReview("ready", raw).note.length, 1500);
});
