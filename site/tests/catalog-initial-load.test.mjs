import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

// Exercise the actual async route component, stubbing network reads only.
const source = readFileSync(new URL("../app/catalog/page.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
});

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function setup(offerIds = ["campaign-a", "campaign-b"]) {
  const offers = deferred();
  const page = deferred();
  const overview = deferred();
  const news = deferred();
  const calls = [];
  const errors = [];
  const exports = {};
  const catalogClient = () => null;
  vm.runInNewContext(outputText, {
    exports, URLSearchParams, console: { error: (...args) => errors.push(args) },
    require(name) {
      switch (name) {
        case "react/jsx-runtime": return jsx;
        case "../lib/property-news-feed": return { getPropertyNews() { calls.push(["news"]); return news.promise; } };
        case "./CatalogClient": return { default: catalogClient };
        case "../lib/public-properties": return { getPublishedProperties(limit, ids) {
          calls.push(["offers", limit, Array.from(ids)]); return offers.promise;
        } };
        case "../lib/catalog-server": return {
          getCatalogPage(filters, offset, onlyIds) {
            calls.push(["page", filters, offset, onlyIds && Array.from(onlyIds)]); return page.promise;
          },
          getCatalogOverview() { calls.push(["overview"]); return overview.promise; },
        };
        case "./filters": return {
          catalogQuery: params => params.toString(),
          readFilters: params => params.toString(),
        };
        case "../lib/new-year-2027": return { getNewYearCampaign: () => ({ offerIds }) };
        default: throw new Error(`Unexpected import: ${name}`);
      }
    },
  });
  function render(params = {}) {
    return exports.default({ searchParams: Promise.resolve(params) });
  }
  function props(result) {
    const client = result.props.children.find(node => node.type === catalogClient);
    assert.ok(client, "catalog client preserved");
    return client.props;
  }
  return { render, props, offers, page, overview, news, calls, errors };
}

const turn = () => new Promise(setImmediate);
const listings = { items: [{ id: "listing-1", title: "Home" }], count: 1, next: null, exact: true };

function finishIndependentReads(s) {
  s.page.resolve(listings);
  s.overview.resolve({ total: 1 });
  s.news.resolve([1, 2, 3, 4]);
}

test("ordinary catalog starts listings, overview and news while campaign offers are unresolved", async () => {
  const s = setup();
  const result = s.render({ category: "sale" });
  await turn();
  assert.deepEqual(s.calls, [
    ["offers", undefined, ["campaign-a", "campaign-b"]],
    ["page", "category=sale", 0, undefined], ["overview"], ["news"],
  ]);
  finishIndependentReads(s);
  s.offers.resolve([{ id: "campaign-b" }]);
  const props = s.props(await result);
  assert.equal(props.initial.page, listings);
  assert.equal(props.initial.query, "category=sale");
  assert.deepEqual(Array.from(props.newYearOfferIds), ["campaign-b"]);
  assert.deepEqual(Array.from(props.latestNews), [1, 2, 3]);
});

test("New Year catalog waits for published campaign IDs only for listings, not overview or news", async () => {
  const s = setup();
  const result = s.render({ newYear: "1", category: "sale" });
  await turn();
  assert.deepEqual(s.calls, [["offers", undefined, ["campaign-a", "campaign-b"]], ["overview"], ["news"]]);
  s.offers.resolve([{ id: "campaign-a" }]);
  await turn();
  assert.deepEqual(s.calls.at(-1), ["page", "newYear=1&category=sale", 0, ["campaign-a"]]);
  finishIndependentReads(s);
  assert.deepEqual(Array.from(s.props(await result).newYearOfferIds), ["campaign-a"]);
});

test("empty or unavailable published campaign list preserves the existing unfiltered fallback", async () => {
  // getPublishedProperties returns [] on a handled Supabase error, as well as no matches.
  for (const offerIds of [[], ["campaign-a"]]) {
    const s = setup(offerIds);
    const result = s.render({ newYear: "1" });
    await turn();
    if (offerIds.length) s.offers.resolve([]);
    await turn();
    assert.equal(s.calls.filter(([type]) => type === "offers").length, offerIds.length ? 1 : 0);
    assert.deepEqual(s.calls.find(([type]) => type === "page"), ["page", "newYear=1", 0, undefined]);
    finishIndependentReads(s);
    assert.deepEqual(Array.from(s.props(await result).newYearOfferIds), []);
  }
});

test("unexpected campaign rejection still rejects the route, without fetching filtered listings", async () => {
  const s = setup();
  const result = s.render({ newYear: "1" });
  const rejection = assert.rejects(result, /campaign error/);
  await turn();
  s.offers.reject(new Error("campaign error"));
  finishIndependentReads(s);
  await rejection;
  assert.equal(s.calls.some(([type]) => type === "page"), false);
});

test("listing failure still renders the catalog error state", async () => {
  const s = setup([]);
  const result = s.render({ category: "sale" });
  await turn();
  s.page.reject(new Error("unavailable"));
  s.overview.resolve({ total: 0 });
  s.news.resolve([]);
  const { initial } = s.props(await result);
  assert.equal(initial.page.failed, true);
  assert.equal(initial.page.count, 0);
  assert.equal(initial.page.items.length, 0);
  assert.equal(s.errors.length, 1);
});
