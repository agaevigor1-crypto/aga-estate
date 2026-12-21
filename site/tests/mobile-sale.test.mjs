import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

const source = readFileSync(new URL("../app/HomeClient.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
});

function home(width, location = {}, language = "RU") {
  const routes = [];
  const selections = [];
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, URLSearchParams,
    window: { matchMedia: query => {
      assert.equal(query, "(width < 640px)");
      return { matches: width < 640 };
    } },
    require(name) {
      if (name === "react/jsx-runtime") return jsx;
      if (name === "react") return { useState: initial => [initial, value => selections.push(value)] };
      if (name === "next/navigation") return { useRouter: () => ({ push: url => routes.push(url) }) };
      if (name === "./components/SiteLanguage") return { useSiteLanguage: () => ({ language }) };
      if (name === "./components/LocationFields") return { emptyLocation: location };
      if (name === "./lib/social-links") return { socialLinks: [] };
      return { default: () => null };
    },
  });
  const buttons = new Map();
  function collect(node) {
    if (Array.isArray(node)) return node.forEach(collect);
    if (!node?.props) return;
    if (node.type === "button") buttons.set(node.props.children, node.props.onClick);
    collect(node.props.children);
  }
  collect(exports.default({ latestNews: [], tickerNews: [], latestProperties: [], newYearOfferIds: [] }));
  return { click: label => buttons.get(label)(), routes, selections };
}

test("one mobile tap opens the initially selected sale category", () => {
  const page = home(390);
  page.click("Продажа");
  assert.deepEqual(page.routes, ["/catalog?category=sale"]);
});

test("mobile sale keeps the selected location across languages", () => {
  for (const [language, sale, location] of [
    ["EN", "For sale", { region: "tashkent-region", city: "angren" }],
    ["UZ", "Sotuv", { region: "tashkent-city", district: "Юнусабадский" }],
  ]) {
    const page = home(639, location, language);
    page.click(sale);
    const url = new URL(page.routes[0], "https://example.org");
    assert.equal(url.pathname, "/catalog");
    assert.deepEqual(Object.fromEntries(url.searchParams), { category: "sale", ...location });
  }
});

test("desktop sale and mobile rent still select a category without navigating", () => {
  for (const [width, label, type] of [[640, "Продажа", "sale"], [1440, "Продажа", "sale"], [375, "Аренда", "rent"]]) {
    const page = home(width);
    page.click(label);
    assert.deepEqual(page.selections, [type]);
    assert.deepEqual(page.routes, []);
  }
});
