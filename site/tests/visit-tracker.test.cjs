const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../app/components/VisitTracker.tsx"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function runTracker(pathname, response = { error: null }, skip = false) {
  const requests = [];
  const listeners = {};
  const storage = new Map();
  let tick;
  const context = {
    exports: {},
    process: { env: { NODE_ENV: "test" } },
    console,
    Date,
    URL,
    crypto: { randomUUID: () => "test-session" },
    sessionStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    document: {
      referrer: "https://example.org/page",
      visibilityState: "visible",
      addEventListener: (name, fn) => { listeners[name] = fn; },
      removeEventListener: (name) => { delete listeners[name]; },
    },
    window: {
      setInterval: (fn) => { tick = fn; return 1; },
      clearInterval: () => {},
    },
    require(name) {
      if (name === "react") return { useEffect: (effect) => effect() };
      if (name === "../lib/traffic") return { skipTraffic: () => skip };
      if (name === "next/navigation") return { usePathname: () => pathname };
      if (name === "../lib/supabase") return { supabase: {
        rpc: (method, args) => ({
          then(resolve, reject) {
            requests.push({ method, args });
            return Promise.resolve(response).then(resolve, reject);
          },
        }),
      } };
      throw new Error("Unexpected import: " + name);
    },
  };
  vm.runInNewContext(compiled, context);
  context.exports.default();
  return { requests, tick: () => tick?.(), visibility: () => listeners.visibilitychange?.() };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("sends the initial page view and subsequent heartbeats", async () => {
  const tracker = runTracker("/catalog");
  await flush();
  assert.equal(tracker.requests.length, 1);
  assert.equal(tracker.requests[0].method, "record_site_visit");
  assert.equal(tracker.requests[0].args.p_path, "/catalog");
  assert.equal(tracker.requests[0].args.p_referrer_host, "example.org");
  assert.equal(tracker.requests[0].args.p_is_page_view, true);
  tracker.tick();
  await flush();
  assert.equal(tracker.requests.length, 2);
  assert.equal(tracker.requests[1].args.p_is_page_view, false);
});

test("excludes own devices and robots", async () => {
  const tracker = runTracker("/catalog", { error: null }, true);
  await flush();
  assert.equal(tracker.requests.length, 0);
});

test("excludes administrator pages", async () => {
  const tracker = runTracker("/admin/visits");
  await flush();
  assert.equal(tracker.requests.length, 0);
});
