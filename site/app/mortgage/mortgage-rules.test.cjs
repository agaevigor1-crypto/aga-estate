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
  assert.equal(quoteMortgage(ofb, input({ phase: "registered" })).parts[0].rate, 20);
  assert.deepEqual(quoteMortgage(ofb, input({ price: 800e6, downPercent: 25, phase: "registered" })).parts.map(p => p.rate), [20, 24]);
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

test("Hamkorbank selects published down-payment bands and income rules", () => {
  const hamkor = program("hamkor-new-build");
  assert.equal(quoteMortgage(hamkor, input({ price: 500e6, downPercent: 20 })).parts[0].rate, 16.88);
  assert.equal(quoteMortgage(hamkor, input({ price: 500e6, downPercent: 20.01 })).parts[0].rate, 16.77);
  assert.equal(quoteMortgage(hamkor, input({ price: 500e6, downPercent: 20, income: "self-employed" })).parts[0].rate, 16.99);
  assert.equal(quoteMortgage(hamkor, input({ price: 900e6, downPercent: 20 })).reason, "limit");
});

test("Ipak Yo‘li and Ipoteka-bank use their own term and down-payment rules", () => {
  const ipak = program("ipak-ipoteka-24");
  assert.equal(quoteMortgage(ipak, input({ downPercent: 40, months: 84 })).parts[0].rate, 21.9);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 40, months: 120 })).parts[0].rate, 23.9);
  assert.equal(quoteMortgage(ipak, input({ downPercent: 25, months: 120, income: "unverified" })).parts[0].rate, 24.9);
  assert.equal(quoteMortgage(program("ipoteka-maqul"), input({ downPercent: 26, months: 120 })).parts[0].rate, 21.5);
  assert.equal(quoteMortgage(program("ipoteka-maqul"), input({ downPercent: 26, months: 119 })).reason, "term");
});

test("schedule totals match the quoted loan and interest", () => {
  const quote = quoteMortgage(program("hamkor-new-build"), input({ price: 500e6, downPercent: 30 }));
  const rows = paymentSchedule(quote.parts, 240);
  assert.equal(rows.length, 240);
  assert.equal(rows.at(-1).balance, 0);
  assert.ok(Math.abs(rows.reduce((sum, row) => sum + row.principal, 0) - quote.loan) < 0.01);
  assert.ok(Math.abs(rows.reduce((sum, row) => sum + row.interest, 0) - quote.interest) < 0.01);
});

const { minimumDeposit, loanCosts, stale } = require("./mortgage-rules.ts");
const {validMortgageProgram} = require("./program-settings.ts");

test("minimum down accounts for caps, tiers, strict inequalities and income",()=>{
  assert.equal(minimumDeposit(program("hamkor-new-build"),input({price:800e6})),320e6);
  assert.equal(minimumDeposit(program("ofb-nadezhnaya"),input()),120e6);
  assert.equal(minimumDeposit({...program("hamkor-new-build"),tariffs:[program("hamkor-new-build").tariffs[1]]},input({price:500e6})),100000001);
  assert.equal(minimumDeposit(program("ipoteka-maqul"),input({income:"self-employed"})),undefined);
});
test("zero rate and split loans cover exactly principal, interest and disclosed costs",()=>{
  assert.equal(monthlyPayment(120e6,0,120),1e6);
  assert.ok(Math.abs(monthlyPayment(100000,6,360)-599.550525)<1e-6);
  const p=program("ofb-nadezhnaya");
  const q=quoteMortgage(p,input({price:800e6,downPercent:25}));
  assert.equal(loanCosts(p,q).complete,false);
  const costs=loanCosts({...p,fees:0,insurance:2000000},q);
  assert.equal(costs.complete,true);
  const total=paymentSchedule(q.parts,240).reduce((s,r)=>s+r.payment,0);
  assert.ok(Math.abs(total+2000000-costs.total)<0.01);
  assert.equal(costs.overpayment,q.interest+2000000);
});
test("missing, future and older reviews do not signal current conditions",()=>{
  for(const d of [undefined,"2026-12-01","2027-01-10"]) assert.ok(stale(d,"2027-01-01"));
  assert.equal(stale("2026-12-02","2027-01-01"),false);
  for(const bad of [{fees:-1},{market:"wrong"},{subsidy:1},{insurance:0.1},{checkedAt:"2026-02-31"}])
    assert.equal(validMortgageProgram({...program("ofb-nadezhnaya"),...bad}),false);
});

test("cash deposit at threshold does not trigger a phantom commercial tranche", () => {
  const p = program("ofb-nadezhnaya");
  for (const delta of [-1, 0, 1]) {
    const q = quoteMortgage(p, input({price:604e6, downPercent:(124e6 - delta) / 604e6 * 100}));
    assert.equal(q.loan,480e6 + delta);
    if (delta > 0) assert.equal(q.reason,"down");
    else assert.equal(q.parts.length,1);
  }
});

test("700m price, 30% down: independently verify each tranche and combined schedule", () => {
  for (const [id, phase, expected] of [
    ["ofb-nadezhnaya","construction",[[480e6,20],[10e6,24]]],
    ["ipoteka-imkoniyat","construction",[[480e6,20],[10e6,23]]],
    ["ipoteka-imkoniyat","registered",[[480e6,18],[10e6,23]]],
    ["infin-nrg","construction",[[490e6,20]]],
    ["infin-nrg","registered",[[420e6,16.5],[70e6,20]]],
    ["asaka-orzu","construction",[[490e6,17]]],
    ["ipoteka-maqul","registered",[[490e6,21.5]]],
  ]) {
    const q = quoteMortgage(program(id),input({price:700e6,downPercent:30,phase}));
    assert.deepEqual(q.parts.map(p=>[p.amount,p.rate]),expected,id);
    let monthly=0, interest=0;
    for (const [i,[amount,rate]] of expected.entries()) {
      const factor = (1+rate/1200)**240;
      const payment = amount * (rate/1200) * factor / (factor-1);
      const cost = payment*240-amount;
      assert.ok(Math.abs(q.parts[i].payment-payment)<0.005);
      assert.ok(Math.abs(q.parts[i].interest-cost)<0.005);
      monthly+=payment;
      interest+=cost;
    }
    assert.ok(Math.abs(q.payment-monthly)<0.005);
    assert.ok(Math.abs(q.interest-interest)<0.005);
    const rows=paymentSchedule(q.parts,240);
    assert.equal(rows.at(-1).balance,0);
    assert.ok(Math.abs(rows.reduce((s,r)=>s+r.interest,0)-interest)<0.005);
  }
});

test("490m: caps, commercial confirmation and flat pricing are distinct",()=>{
  const args=input({price:700e6,downPercent:30,phase:"registered"});
  assert.equal(quoteMortgage(program("hamkor-new-build"),args).reason,"limit");
  assert.equal(quoteMortgage(program("hamkor-new-build"),{...args,income:"self-employed"}).parts[0].rate,16.99);
  assert.equal(quoteMortgage(program("ipoteka-imkoniyat"),{...args,income:"self-employed",coBorrower:true}).parts[0].amount,490e6);
  const siz=program("asaka-siz");
  assert.equal(quoteMortgage(siz,args).reason,"commercial-rate");
  for(const mode of ["flat","split"]) {
    const q=quoteMortgage(siz,{...args,sizRate:21.5,sizPricing:mode});
    assert.deepEqual(q.parts.map(p=>[p.amount,p.rate]),mode==="flat"?[[490e6,21.5]]:[[420e6,16.5],[70e6,21.5]]);
  }
});
