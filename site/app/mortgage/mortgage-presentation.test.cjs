const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");

for (const extension of [".ts", ".tsx"]) {
  require.extensions[extension] = (module, filename) => {
    const source = fs.readFileSync(filename, "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    module._compile(compiled, filename);
  };
}

let state = [], cursor = 0;
const originalLoad = Module._load;
Module._load = function(request, parent, ...rest) {
  if (parent?.filename.endsWith("MortgageCalculator.tsx")) {
    if (request === "react") return { useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = typeof initial === "function" ? initial() : initial;
      return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    }};
    if (request === "../components/SiteLanguage") return { useSiteLanguage: () => ({ language: "RU" }) };
  }
  return originalLoad.call(this, request, parent, ...rest);
};
const Calculator = require("./MortgageCalculator.tsx").default;
Module._load = originalLoad;

function render(reset = false) {
  if (reset) state = [];
  cursor = 0;
  return Calculator({ initialPrice: "", initialCurrency: "UZS", settings: {
    programs: require("./programs.ts").mortgagePrograms, sheetDate: "2026-12-18",
  }});
}
function nodes(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(item => nodes(item, predicate));
  if (!tree || typeof tree !== "object") return [];
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join("");
  if (tree == null || typeof tree === "boolean") return "";
  if (typeof tree !== "object") return String(tree);
  return text(tree.props?.children);
}
function button(tree, label) {
  const found = nodes(tree, node => node.type === "button" && text(node).includes(label));
  assert.ok(found.length, "Missing button " + label);
  return found[0];
}

test("quick calculation groups offers by bank and keeps NRG offers available", () => {
  let tree = render(true);
  assert.ok(text(tree).includes("Быстрый расчёт"));
  assert.ok(text(tree).includes("Предложения по банкам"));
  button(tree, "Заполнить пример").props.onClick();
  tree = render();
  const headings = nodes(tree, node => node.type === "h3").map(text);
  for (const bank of ["OFB", "Asakabank", "Hamkorbank", "InfinBank", "Ipoteka-bank", "Ipak Yo‘li"]) {
    assert.ok(headings.some(heading => heading.startsWith(bank + " ")), "Missing bank " + bank);
  }
  assert.ok(text(tree).includes("Первый платёж"));
  button(tree, "NRG-BI").props.onClick();
  tree = render();
  assert.ok(text(tree).includes("Предложения для первичного рынка NRG-BI"));
  assert.ok(!nodes(tree, node => node.type === "h3").map(text).some(heading => heading.startsWith("OFB ")));
});

test("terms expand independently and a selected offer supports manual rate and schedule", () => {
  let tree = render(true);
  button(tree, "Заполнить пример").props.onClick();
  tree = render();
  const card = nodes(tree, node => node.type === "article" && text(node).includes("Ипотека на новостройку"))[0];
  assert.ok(card);
  button(card, "Условия и источник").props.onClick();
  tree = render();
  const expanded = nodes(tree, node => node.type === "button" && node.props["aria-expanded"] === true);
  assert.equal(expanded.length, 1);
  const selected = nodes(tree, node => node.type === "article" && text(node).includes("Ипотека на новостройку"))[0];
  global.requestAnimationFrame = () => 0;
  button(selected, "Расчёт и график").props.onClick();
  tree = render();
  button(tree, "Своя ставка").props.onClick();
  tree = render();
  const rate = nodes(tree, node => node.type === "input" && node.props.step === "0.01" && node.props.max === "100")[0];
  assert.ok(rate);
  rate.props.onChange({ target: { value: "18" } });
  tree = render();
  assert.ok(text(tree).includes("Ручная ставка применяется"));
  button(tree, "Скачать PDF");
  button(tree, "Скачать график CSV");
  assert.ok(text(tree).includes("График платежей"));
  delete global.requestAnimationFrame;
});

