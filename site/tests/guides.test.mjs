import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path) {
  const exports = {};
  const source = fs.readFileSync(new URL("../app/guides/" + path, import.meta.url), "utf8");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports });
  return exports;
}

test("every legal note has text, a secure source and a known status", () => {
  const { topics, statuses } = load("content.ts");
  assert.equal(new Set(topics.map(({ id }) => id)).size, topics.length);
  for (const { entries } of topics) for (const { title, text, links, status } of entries) {
    assert.ok(text.length && links.length, title);
    for (const [, href] of links) assert.match(href, /^https:\/\//);
    if (status) assert.ok(statuses[status], title);
  }
});

test("a law that is not signed is never shown as in force", () => {
  const { topics } = load("content.ts");
  assert.equal(topics.find(({ id }) => id === "new-2027").entries.find(({ title }) => title.includes("Эскроу")).status, "waiting");
});

test("practice questions have one valid answer and answers are not always in one place", () => {
  const { questions } = load("ekzamen-rieltora/questions.ts");
  assert.equal(questions.length, 20);
  for (const { text, options, answer, why } of questions) {
    assert.equal(new Set(options).size, 3, text);
    assert.ok(options[answer] && why, text);
  }
  for (const position of [0, 1, 2]) assert.ok(questions.filter(({ answer }) => answer === position).length >= 5);
});
