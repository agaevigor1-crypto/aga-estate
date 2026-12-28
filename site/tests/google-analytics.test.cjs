const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../app/components/GoogleAnalyticsTracker.tsx"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function setup(host = "www.agaestate.uz") {
  const scripts = [];
  const window = { location: { hostname: host, origin: "https://" + host } };
  const document = {
    referrer: "https://example.org/private?token=secret",
    createElement: () => ({}),
    head: { appendChild: (script) => scripts.push(script) },
  };
  const context = {
    exports: {}, window, document, URL, Date,
    require(name) {
      if (name === "react") return { useEffect: () => {} };
      if (name === "../lib/traffic") return { skipTraffic: () => false };
      if (name === "next/navigation") return { usePathname: () => "/" };
      throw new Error("Unexpected import: " + name);
    },
  };
  vm.runInNewContext(compiled, context);
  const commands = () => (window.dataLayer ?? []).map((entry) => Array.from(entry));
  return { track: context.exports.trackGooglePageView, window, scripts, commands };
}

test("tracks public production pages once with sanitized URLs", () => {
  const tracker = setup();
  tracker.track("/catalog?phone=secret#fragment");
  tracker.track("/catalog");
  tracker.track("/property/123");
  assert.equal(tracker.scripts.length, 1);
  assert.match(tracker.scripts[0].src, /G-PXVH9KQZQB$/);
  const events = tracker.commands().filter((c) => c[0] === "event");
  assert.equal(events.length, 2);
  assert.equal(events[0][2].page_location, "https://www.agaestate.uz/catalog");
  assert.equal(events[0][2].page_referrer, "https://example.org/");
  assert.equal(events[1][2].page_referrer, "https://www.agaestate.uz/catalog");
  assert.equal(tracker.commands().find((c) => c[0] === "config")[2].send_page_view, false);
});

test("excludes private routes and preview domains", () => {
  const tracker = setup();
  tracker.track("/account?code=secret");
  tracker.track("/admin/visits");
  assert.equal(tracker.scripts.length, 0);
  tracker.track("/");
  tracker.track("/account");
  assert.equal(tracker.window["ga-disable-G-PXVH9KQZQB"], true);
  assert.equal(tracker.commands().filter((c) => c[0] === "event").length, 1);
  const preview = setup("preview.vercel.app");
  preview.track("/");
  assert.equal(preview.scripts.length, 0);
});
