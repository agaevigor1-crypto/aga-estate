import type { MortgageProgram, MortgageTariff, RateRule } from "./programs";

export type MortgageInputs = {
  price: number;
  downPercent: number;
  months: number;
  phase: "construction" | "registered";
  coBorrower?: boolean;
  income?: "confirmed" | "self-employed" | "unverified";
  cbuRate: number;
  refinanceRate: number | null;
  sizPricing?: "flat" | "split";
  sizRate?: number | null;
};

export type LoanPart = { amount: number; rate: number; months: number; payment: number; interest: number };
export type MortgageQuote = {
  status: "ok" | "ineligible" | "needs-rate";
  reason?: "input" | "down" | "down-range" | "term" | "limit" | "minimum" | "rate" | "commercial-rate" | "income" | "phase" | "co-borrower";
  requiredDown?: number;
  loan: number;
  parts: LoanPart[];
  payment: number;
  interest: number;
  maxRate: number;
};

export function monthlyPayment(principal: number, rate: number, months: number) {
  if (![principal, rate, months].every(Number.isFinite) || principal <= 0 || rate < 0 ||
      !Number.isInteger(months) || months < 1) return null;
  const r = rate / 1200;
  const payment = r === 0 ? principal / months : principal * r / -Math.expm1(-months * Math.log1p(r));
  return Number.isFinite(payment) ? payment : null;
}

export function requiredDown(program: MortgageProgram, loan: number, income: MortgageInputs["income"] = "confirmed") {
  const applicable = program.tariffs.filter((tariff) => !tariff.incomeTypes || tariff.incomeTypes.includes(income ?? "confirmed"));
  const base = Math.min(...(applicable.length ? applicable : program.tariffs).map((tariff) => tariff.minDown));
  const above = program.threshold && loan > program.threshold ? program.minDownAboveThreshold ?? 0 : 0;
  const incomeDown = income === "unverified" ? program.incomeRules?.unverifiedMinDown ?? 0
    : income === "self-employed" && program.threshold && loan > program.threshold ? program.incomeRules?.selfEmployedMinDownAbove ?? 0 : 0;
  if (income === "self-employed" && program.selfEmployedMinDown) {
    return Math.max(program.selfEmployedMinDown, above, incomeDown);
  }
  return Math.max(base, above, incomeDown);
}

function rateValue(rate: RateRule["base"], input: MortgageInputs) {
  if (rate === "cbu+2.5") return Number.isFinite(input.cbuRate) && input.cbuRate > 0 ? input.cbuRate + 2.5 : null;
  if (rate === "refinance") return input.refinanceRate !== null && Number.isFinite(input.refinanceRate) && input.refinanceRate >= 0 ? input.refinanceRate : null;
  return rate;
}

export function findTariff(program: MortgageProgram, input: MortgageInputs): MortgageTariff | undefined {
  return program.tariffs.filter((tariff) =>
    (!tariff.incomeTypes || tariff.incomeTypes.includes(input.income ?? "confirmed")) &&
    (tariff.minDownExclusive ? input.downPercent > tariff.minDown : tariff.minDown <= input.downPercent + 1e-8) && (!tariff.months ||
      (program.termBands ? input.months <= tariff.months : tariff.months === input.months))
  ).sort((a, b) => b.minDown - a.minDown || (a.months ?? Infinity) - (b.months ?? Infinity))[0];
}

// Normalize once to tiyin before comparing caps or splitting principal.
// Percentages reconstructed from a cash deposit can straddle an exact threshold.
export function loanAmount(price: number, downPercent: number) {
  return Math.round((price - price * downPercent / 100) * 100) / 100;
}

export function quoteMortgage(program: MortgageProgram, input: MortgageInputs): MortgageQuote {
  const loan = loanAmount(input.price, input.downPercent);
  const empty = { loan, parts: [], payment: 0, interest: 0, maxRate: 0 };
  const fail = (reason: MortgageQuote["reason"], required?: number): MortgageQuote =>
    ({ ...empty, status: "ineligible", reason, requiredDown: required });
  if (![input.price, input.downPercent, input.months].every(Number.isFinite) ||
      input.price <= 0 || input.downPercent < 0 || input.downPercent >= 100 || loan <= 0 ||
      !Number.isInteger(input.months) || input.months < 1) return fail("input");
  if (program.phases && !program.phases.includes(input.phase)) return fail("phase");
  if (program.incomeTypes && !program.incomeTypes.includes(input.income ?? "confirmed")) return fail("income");
  if (input.income === "self-employed" && program.requiresCoBorrower && !input.coBorrower) return fail("co-borrower");
  if (input.income === "unverified" && program.kind === "housing" && !program.incomeRules) return fail("income");
  if (input.income === "unverified" && program.incomeRules && loan > program.incomeRules.unverifiedMaxLoan) return fail("income");
  const minDown = requiredDown(program, loan, input.income);
  if (input.downPercent + 1e-8 < minDown) return fail("down", minDown);
  if (program.maxDownExclusive !== undefined && input.downPercent >= program.maxDownExclusive) return fail("down-range");
  if (program.maxMonths !== null && input.months > program.maxMonths) return fail("term");
  if (program.minMonths !== undefined && input.months < program.minMonths) return fail("term");
  const tariff = findTariff(program, input);
  if (!tariff) return fail("term");
  if (loan > Math.min(program.maxLoan ?? Infinity, tariff.maxLoan ?? Infinity)) return fail("limit");
  if (loan < (program.minLoan ?? 0)) return fail("minimum");
  let rule = tariff[input.phase];
  if (input.income === "self-employed" && program.selfEmployedRate !== undefined) rule = { base: program.selfEmployedRate };
  const base = rateValue(rule.base, input);
  if (base === null) return { ...empty, status: "needs-rate", reason: "rate" };
  if (rule.confirmExcess && rule.threshold && loan > rule.threshold) {
    if (!input.sizPricing || input.sizRate == null || !Number.isFinite(input.sizRate) || input.sizRate < 0) {
      return { ...empty, status: "needs-rate", reason: "commercial-rate" };
    }
    rule = input.sizPricing === "flat" ? { base: input.sizRate } : { ...rule, excess: input.sizRate };
  }
  const effectiveBase = rateValue(rule.base, input);
  if (effectiveBase === null) return { ...empty, status: "needs-rate", reason: "rate" };
  const amounts = rule.threshold && rule.excess !== undefined && loan > rule.threshold
    ? [{ amount: rule.threshold, rate: effectiveBase, months: Math.min(input.months, rule.baseMonths ?? input.months) },
      { amount: loan - rule.threshold, rate: rule.excess, months: Math.min(input.months, rule.excessMonths ?? input.months) }]
    : [{ amount: loan, rate: effectiveBase, months: Math.min(input.months, rule.baseMonths ?? input.months) }];
  const parts: LoanPart[] = [];
  for (const item of amounts) {
    const payment = monthlyPayment(item.amount, item.rate, item.months);
    if (payment === null) return fail("input");
    parts.push({ ...item, payment, interest: Math.max(0, payment * item.months - item.amount) });
  }
  return {
    status: "ok", loan, parts,
    payment: parts.reduce((sum, part) => sum + part.payment, 0),
    interest: parts.reduce((sum, part) => sum + part.interest, 0),
    maxRate: Math.max(...parts.map((part) => part.rate)),
  };
}

export function paymentSchedule(parts: LoanPart[], months: number) {
  const balances = parts.map((part) => part.amount);
  return Array.from({ length: months }, (_, index) => {
    let payment = 0, principal = 0, interest = 0;
    parts.forEach((part, partIndex) => {
      if (index >= part.months) return;
      const balance = balances[partIndex];
      const partInterest = balance * part.rate / 1200;
      const partPrincipal = index === part.months - 1 ? balance : Math.min(balance, Math.max(0, part.payment - partInterest));
      balances[partIndex] = Math.max(0, balance - partPrincipal);
      payment += partPrincipal + partInterest;
      principal += partPrincipal;
      interest += partInterest;
    });
    return { month: index + 1, payment, principal, interest, balance: balances.reduce((sum, value) => sum + value, 0) };
  });
}

// Evaluate discontinuities, including exclusive tariffs and changes in the loan cap.
// The smallest usable whole-sum deposit may exceed the advertised percentage.
export function minimumDeposit(program: MortgageProgram, input: MortgageInputs) {
  const candidates = new Set<number>();
  const add = (value?: number) => {
    if (value === undefined || !Number.isFinite(value)) return;
    candidates.add(Math.ceil(value));
    candidates.add(Math.floor(value) + 1);
  };
  for (const percent of [0, program.selfEmployedMinDown, program.minDownAboveThreshold,
    program.incomeRules?.unverifiedMinDown, program.incomeRules?.selfEmployedMinDownAbove,
    ...program.tariffs.map(t => t.minDown)]) {
    if (percent !== undefined) add(input.price * percent / 100);
  }
  for (const limit of [program.maxLoan, program.threshold, program.incomeRules?.unverifiedMaxLoan,
    ...program.tariffs.flatMap(t => [t.maxLoan, t[input.phase].threshold])]) {
    if (limit) add(input.price - limit);
  }
  return Array.from(candidates).filter(n => n >= 0 && n < input.price).sort((a,b) => a-b)
    .find(n => quoteMortgage(program, {...input, downPercent: n * 100 / input.price}).status === "ok");
}

export function loanCosts(program: MortgageProgram, quote: MortgageQuote) {
  const complete = program.fees !== undefined && program.insurance !== undefined;
  const overpayment = quote.interest + (program.fees ?? 0) + (program.insurance ?? 0);
  return { complete, overpayment, total: quote.loan + overpayment };
}

export function stale(checked: string | undefined, today: string) {
  if (!checked || checked > today) return true;
  const age = Date.parse(today) - Date.parse(checked);
  return !Number.isFinite(age) || age > 30 * 86400000;
}
