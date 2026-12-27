const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, "../app/lib/traffic.ts"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const load = (extra = {}) => { const context = { exports: {}, Date, ...extra }; vm.runInNewContext(code, context); return context.exports; };
const row = (started_at, duration_seconds, page_views, more = {}) => ({ started_at, last_seen_at: started_at, duration_seconds, page_views, entry_path: "/", current_path: "/", referrer_host: null, ...more });

test("короткие записи не попадают в активные, день считается по Ташкенту", () => {
  const { trafficSummary } = load();
  const now = Date.parse("2026-12-27T16:00:00Z");
  const result = trafficSummary([
    row("2026-12-27T15:59:00Z", 27, 1, { referrer_host: "www.google.com", entry_path: "/property/a", current_path: "/property/a" }),
    row("2026-12-26T19:30:00Z", 0, 2), // 27.12 00:30 по Ташкенту
    row("2026-12-26T18:30:00Z", 60, 1), // 26.12
    row("2026-12-27T10:00:00Z", 0, 1), // робот
  ], now);
  assert.equal(result.online, 1);
  assert.equal(result.periods.map((item) => [item.days, item.active, item.all].join()).join(" "), "1,2,3 7,3,4 30,3,4 90,3,4");
  assert.equal(result.days.at(-1).active, 2);
  assert.equal(result.sources.find(([name]) => name === "Google")[1], 1);
  assert.equal(result.listings[0].join(), "/property/a,1");
});

test("свои устройства и роботы не считаются", () => {
  const run = (userAgent, saved, webdriver = false, host = "www.agaestate.uz") => load({ location: { hostname: host }, navigator: { userAgent, webdriver }, localStorage: { getItem: () => saved } }).skipTraffic();
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1";
  assert.equal(run(phone, null), false);
  assert.equal(run(phone, "0"), false);
  assert.equal(run(phone, "1"), true);
  assert.equal(run("Googlebot/2.1", null), true);
  assert.equal(run(phone, null, true), true);
  assert.equal(run(phone, null, false, "aga-estate-git-x.vercel.app"), true);
});
