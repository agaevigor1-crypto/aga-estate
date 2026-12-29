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

test("journal links, anchors and facts of the day are valid", () => {
  const { articles, dailyFacts, factOfDay } = load("zhurnal/journal.ts");
  const slugs = articles.map(({ slug }) => slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const { slug, title, description, blocks, links } of articles) {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(title.length <= 70 && description.length <= 170, slug);
    assert.equal(new Set(blocks.map(({ id }) => id)).size, blocks.length, slug);
    for (const { id, plan } of blocks) if (plan) {
      // Комнаты закрывают весь прямоугольник 100×60 без щелей.
      assert.equal(plan.reduce((sum, [, , w, h]) => sum + w * h, 0), 6000, id);
      for (const [x, y, w, h] of plan) assert.ok(x + w <= 100 && y + h <= 60, id);
    }
    for (const [, href] of links) assert.match(href, /^https:\/\//);
  }
  for (const { slug } of dailyFacts) assert.ok(slugs.includes(slug));
  // Факт меняется в полночь по Ташкенту (19:00 UTC).
  const midnight = Date.UTC(2026, 11, 28, 19);
  assert.notEqual(factOfDay(midnight - 1).text, factOfDay(midnight).text);
});
