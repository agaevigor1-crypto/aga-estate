import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const load = (path, modules) => {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, URLSearchParams, require(name) {
    if (name === "react/jsx-runtime") return jsx;
    if (name in modules) return modules[name];
    return { default: () => null };
  } });
  return exports;
};
const social = load("../app/lib/social-links.ts", {});
const languageModule = load("../app/lib/site-language.ts", {});
const { default: TelegramChannelLink } = load("../app/components/TelegramChannelLink.tsx", {
  "../lib/social-links": social, "../lib/site-language": languageModule,
});
const linkModule = { default: TelegramChannelLink };
const languages = {
  RU: "Новые объекты и снижение цен в Telegram",
  UZ: "Telegram’da yangi obyektlar va narx pasayishi",
  EN: "New listings and price drops on Telegram",
};
function wrappers(language) {
  return {
    "react": {
      useState: value => [value, () => {}],
      useRef: () => ({ current: null }), useEffect: () => {},
      useMemo: fn => fn(), useCallback: fn => fn,
    },
    "next/navigation": { useRouter: () => ({ push() {} }), useSearchParams: () => new URLSearchParams() },
    "next/link": { default: props => jsx.jsx("a", props) },
    "./components/SiteLanguage": { useSiteLanguage: () => ({ language }) },
    "../components/SiteLanguage": { useSiteLanguage: () => ({ language }) },
    "./lib/site-language": languageModule,
    "../lib/site-language": languageModule,
    "./components/TelegramChannelLink": linkModule,
    "../components/TelegramChannelLink": linkModule,
    "./lib/social-links": social, "../lib/social-links": social,
    "./components/LocationFields": { LocationFields: () => null, emptyLocation: {} },
    "../components/LocationFields": { LocationFields: () => null },
    "./components/NewYearDecor": { NewYearHeroDecor: () => null },
    "../components/NewYearDecor": { NewYearHeroDecor: () => null },
    "./components/NewYear2027": { NewYearBanner: () => null, NewYearRibbon: () => null },
    "../components/NewYear2027": { NewYearRibbon: () => null },
  };
}
const homeProps = { latestNews: [], tickerNews: [], latestProperties: [], showNewYear: false, newYearOfferIds: [] };
const page = { items: [], count: 0, next: null, exact: true };
function home(language) {
  return load("../app/HomeClient.tsx", wrappers(language)).default(homeProps);
}
function catalog(language, { loading = false, failed = false, next = null } = {}) {
  const filters = { deal: "", types: [], rooms: "", renovation: "", q: "", price: {}, area: {}, floor: {}, totalFloors: {} };
  const state = { ...page, next };
  const result = load("../app/catalog/CatalogClient.tsx", {
    ...wrappers(language),
    "./filters": { readFilters: () => filters, catalogQuery: () => "", filterKeys: [], numberFilters: [], toggleCategory: () => "" },
    "../lib/catalog-query": { catalogPageSize: 24 },
    "./useCatalog": { useCatalog: () => ({ page: state, failed, loading }), useCatalogPins: () => [], useCards: () => ({ cards: [] }) },
  });
  return result.default({ initial: { query: "", page: state }, overview: { prices: {}, legacyDistricts: [] }, latestNews: [], newYearOfferIds: [] });
}
const occurrences = (html, label) => html.split(label).length - 1;
for (const [language, label] of Object.entries(languages)) {
  test(`${language}: exact channel URL is a normal, safe link with translated invitation`, () => {
    const node = TelegramChannelLink({ language });
    assert.equal(node.type, "a");
    assert.equal(node.props.href, "https://t.me/orient_luxury_uz");
    assert.equal(node.props.target, "_blank");
    assert.equal(node.props.rel, "noopener noreferrer");
    assert.equal(node.props.onClick, undefined, "existing delegated Metrica click handler only");
    assert.match(renderToStaticMarkup(node), /min-h-11/);
    assert.ok(renderToStaticMarkup(node).includes(label));
  });
  test(`${language}: home hero and catalog hero + empty results have channel CTA`, () => {
    const h = renderToStaticMarkup(home(language));
    const c = renderToStaticMarkup(catalog(language));
    assert.equal(occurrences(h, label), 1);
    assert.ok(h.indexOf(label) < h.indexOf("<h1"), "home CTA is before headline to fit the mobile first screen");
    assert.equal(occurrences(c, label), 2);
    assert.ok(c.indexOf(label) < c.indexOf('id="listings"'));
    assert.ok(c.lastIndexOf(label) > c.indexOf('id="listings"'));
  });
}
for (const state of [{ loading: true }, { failed: true }, { next: 24 }]) {
  test(`catalog does not claim an empty result while ${JSON.stringify(state)}`, () => {
    assert.equal(occurrences(renderToStaticMarkup(catalog("RU", state)), languages.RU), 1);
  });
}

// These fixture builders can also be consumed by a local browser smoke check.
export { home, catalog, load, wrappers };
