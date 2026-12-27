import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = path => readFile(new URL("../app/"+path, import.meta.url),"utf8");

test("root layout does not force every route to canonical homepage", async () => {
  assert.doesNotMatch(await source("layout.tsx"), /alternates:\s*\{\s*canonical/);
  assert.match(await source("page.tsx"), /canonical:\s*"\/"/);
});
test("public news and privacy specify their own canonical route", async () => {
  assert.match(await source("news/page.tsx"),/canonical:\s*"\/news"/);
  assert.match(await source("privacy/page.tsx"),/canonical:\s*"\/privacy"/);
  assert.match(await source("catalog/page.tsx"),/canonical:\s*"\/catalog"/);
});
test("admin routes are private by metadata; ordinary public routes are not changed", async () => {
  const layout = await source("admin/layout.tsx");
  assert.match(layout,/robots:\s*\{\s*index:\s*false,\s*follow:\s*false/);
  assert.match(await source("layout.tsx"),/robots:\s*\{\s*index:\s*true/);
});
