const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  module._compile(compiled, filename);
};

const { mortgagePrograms } = require("./programs.ts");
const { monthlyPayment, quoteMortgage, paymentSchedule } = require("./mortgage-rules.ts");
const program = (id) => mortgagePrograms.find((item) => item.id === id);
const input = (overrides = {}) => ({ price: 600e6, downPercent: 20, months: 240,
  phase: "construction", coBorrower: false, income: "confirmed", cbuRate: 14, refinanceRate: null, ...overrides });

test("NRG Orzudagi Uy uses the 50% down-payment tier", () => {
  const nrg = program("asaka-orzu");
  assert.equal(quoteMortgage(nrg, input({ downPercent: 29 })).reason, "down");
  assert.equal(quoteMortgage(nrg, input({ downPercent: 49.99 })).parts[0].rate, 17);
  assert.equal(quoteMortgage(nrg, input({ downPercent: 50 })).parts[0].rate, 15.5);
  assert.equal(quoteMortgage(nrg, input({ phase: "registered" })).reason, "phase");
});

test("user-supplied NRG 30% / 17.5% scenario remains separate from bank offers", () => {
  const nrg = program("user-nrg-30");
  assert.equal(nrg.userProvided, true);
  assert.equal(quoteMortgage(nrg, input({ downPercent: 30 })).parts[0].rate, 17.5);
  assert.equal(quoteMortgage(nrg, input({ downPercent: 50 })).reason, "down-range");
});

test("NRG programs are explicitly grouped separately from general bank offers", () => {
  for (const id of ["asaka-orzu", "asaka-siz", "infin-nrg", "user-nrg-30", "ofb-parking"]) {
    assert.equal(program(id).nrg, true);
  }
  assert.notEqual(program("ofb-nadezhnaya").nrg, true);
  assert.notEqual(program("ofb-parking-standard").nrg, true);
});

test("OFB uses loan amount, not price, for the 480m threshold", () => {
  const ofb = program("ofb-nadezhnaya");
  assert.equal(quoteMortgage(ofb, input()).parts[0].rate, 20);
  assert.equal(quoteMortgage(ofb, input({ price: 800e6 })).requiredDown, 25);
  const quote = quoteMortgage(ofb, input({ price: 800e6, downPercent: 25 }));
  assert.deepEqual(quote.parts.map(({ amount, rate }) => [amount, rate]), [[480e6, 20], [120e6, 24]]);
  assert.equal(quoteMortgage(ofb, input({ phase: "registered" })).status, "needs-rate");
  assert.equal(quoteMortgage(ofb, input({ phase: "registered", refinanceRate: 18 })).parts[0].rate, 18);
});

test("OFB income and Ipoteka-bank co-borrower requirements affect eligibility", () => {
  const ofb = program("ofb-nadezhnaya");
  assert.equal(quoteMortgage(ofb, input({ income: "unverified" })).requiredDown, 25);
  assert.equal(quoteMortgage(ofb, input({ price: 800e6, downPercent: 25, income: "unverified" })).reason, "income");
  assert.equal(quoteMortgage(ofb, input({ price: 800e6, downPercent: 25, income: "self-employed" })).requiredDown, 30);
  const ipoteka = program("ipoteka-imkoniyat");
  assert.equal(quoteMortgage(ipoteka, input({ income: "self-employed" })).reason, "co-borrower");
  assert.equal(quoteMortgage(ipoteka, input({ downPercent: 30, income: "self-employed", coBorrower: true })).parts[0].rate, 23);
  assert.equal(quoteMortgage(ipoteka, input({ downPercent: 20, income: "confirmed" })).status, "ok");
  assert.deepEqual(quoteMortgage(ipoteka, input({ price: 800e6, downPercent: 25, phase: "registered" })).parts.map(p => p.rate), [18, 23]);
});

test("InfinBank uses the Tashkent 420m threshold and editable CBU rate", () => {
  const quote = quoteMortgage(program("infin-nrg"), input({ phase: "registered" }));
  assert.deepEqual(quote.parts.map(({ amount, rate }) => [amount, rate]), [[420e6, 16.5], [60e6, 20]]);
});

test("Siz uchun requires confirmation for commercial pricing above 420m", () => {
  const asaka = program("asaka-siz");
  const values = input({ phase: "registered" });
  assert.equal(quoteMortgage(asaka, values).status, "needs-rate");
  assert.deepEqual(quoteMortgage(asaka, { ...values, sizPricing: "split", sizRate: 21.5 }).parts.map(p => p.rate), [16.5, 21.5]);
  assert.deepEqual(quoteMortgage(asaka, { ...values, sizPricing: "flat", sizRate: 21.5 }).parts.map(p => p.rate), [21.5]);
});

test("term grids and amortization preserve principal across different durations", () => {
  assert.equal(quoteMortgage(program("ofb-parking"), input({ price: 200e6, downPercent: 50, months: 48 })).parts[0].rate, 15.5);
  assert.equal(quoteMortgage(program("ofb-parking"), input({ price: 200e6, downPercent: 50, months: 36 })).parts[0].rate, 0);
  assert.equal(quoteMortgage(program("asaka-harakat"), input({ price: 1e9, downPercent: 30, months: 36 })).reason, "term");
  assert.equal(monthlyPayment(1200, 0, 12), 100);
  const quote = quoteMortgage(program("archive-asaka-165"), input({ price: 1e9, downPercent: 30, months: 220 }));
  assert.deepEqual(quote.parts.map(p => p.months), [220, 100]);
  const schedule = paymentSchedule(quote.parts, 220);
  assert.equal(schedule.at(-1).balance, 0);
  assert.ok(Math.abs(schedule.reduce((sum, row) => sum + row.principal, 0) - quote.loan) < 0.01);
});

test("Ipak Yuli NRG business uses published term bands", () => {
  const ipak = program("ipak-business");
  assert.equal(ipak.nrg, true);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 30, months: 48 })).parts[0].rate, 0);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 30, months: 51 })).parts[0].rate, 7);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 50, months: 60 })).parts[0].rate, 0);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 40, months: 70 })).parts[0].rate, 10);
});
