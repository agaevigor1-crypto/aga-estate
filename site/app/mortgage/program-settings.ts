import { mortgagePrograms, mortgageSheetDate, type MortgageProgram, type RateRule } from "./programs";

export type MortgageSettings = { programs: MortgageProgram[]; sheetDate: string; catalogVersion?: number };

const catalogVersion = 2;
const incomeTypes = ["confirmed", "self-employed", "unverified"];
const validIncomeTypes = (value: unknown) => value === undefined || (Array.isArray(value) && value.length > 0 && value.every((item) => incomeTypes.includes(item)));

const numeric = (value: unknown, min = 0) =>
  typeof value === "number" && Number.isFinite(value) && value >= min;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const optionalNumber = (value: unknown, min = 0) => value === undefined || numeric(value, min);

function validRule(value: unknown): value is RateRule {
  if (!record(value)) return false;
  return (numeric(value.base) || value.base === "cbu+2.5" || value.base === "refinance") &&
    optionalNumber(value.threshold, 1) && optionalNumber(value.excess) &&
    optionalNumber(value.baseMonths, 1) && optionalNumber(value.excessMonths, 1) &&
    (value.confirmExcess === undefined || typeof value.confirmExcess === "boolean");
}

export function validMortgageProgram(value: unknown): value is MortgageProgram {
  if (!record(value) || typeof value.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(value.id) ||
      typeof value.bank !== "string" || !value.bank.trim() || value.bank.length > 120 ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 160 ||
      !["housing", "parking", "commercial"].includes(String(value.kind)) ||
      !(value.maxLoan === null || numeric(value.maxLoan, 1)) ||
      !(value.maxMonths === null || (numeric(value.maxMonths, 1) && Number.isInteger(value.maxMonths))) ||
      !optionalNumber(value.minLoan) || !optionalNumber(value.minMonths, 1) || !validIncomeTypes(value.incomeTypes) ||
      !(value.validUntil === undefined || (typeof value.validUntil === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.validUntil))) || !optionalNumber(value.threshold, 1) ||
      !optionalNumber(value.minDownAboveThreshold) || !optionalNumber(value.maxDownExclusive) ||
      !optionalNumber(value.selfEmployedMinDown) || !optionalNumber(value.selfEmployedRate) ||
      !Array.isArray(value.tariffs) || !value.tariffs.length || value.tariffs.length > 200) return false;
  if (!optionalNumber(value.apr) || (value.market !== undefined && !["primary","secondary","both"].some(m => m === value.market)) ||
      ![value.fees, value.insurance].every(n => n === undefined || (numeric(n) && Number.isSafeInteger(n))) ||
      ![value.subsidy, value.hidden, value.sponsored].every(v => v === undefined || typeof v === "boolean") ||
      (value.partnerId !== undefined && (typeof value.partnerId !== "string" || !/^[a-z0-9-]{1,80}$/.test(value.partnerId))) ||
      (value.checkedAt !== undefined && (!value.source || typeof value.checkedAt !== "string" ||
        !Number.isFinite(Date.parse(value.checkedAt)) || new Date(value.checkedAt).toISOString().slice(0,10) !== value.checkedAt))) return false;
  if (value.source !== undefined && (typeof value.source !== "string" || !/^https?:\/\/[^\s]+$/i.test(value.source))) return false;
  if (value.phases !== undefined && (!Array.isArray(value.phases) || !value.phases.length ||
      !value.phases.every((phase) => phase === "construction" || phase === "registered"))) return false;
  if (value.incomeRules !== undefined && (!record(value.incomeRules) ||
      !numeric(value.incomeRules.unverifiedMaxLoan, 1) || !numeric(value.incomeRules.unverifiedMinDown) ||
      !numeric(value.incomeRules.selfEmployedMinDownAbove))) return false;
  return value.tariffs.every((tariff) => record(tariff) && numeric(tariff.minDown) &&
    Number(tariff.minDown) < 100 && validIncomeTypes(tariff.incomeTypes) &&
    (tariff.minDownExclusive === undefined || typeof tariff.minDownExclusive === "boolean") && optionalNumber(tariff.months, 1) &&
    optionalNumber(tariff.maxLoan, 1) && validRule(tariff.construction) && validRule(tariff.registered));
}

export function validSettings(value: unknown): value is MortgageSettings {
  if (!record(value) || typeof value.sheetDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.sheetDate) ||
      !Number.isFinite(Date.parse(value.sheetDate)) || !optionalNumber(value.catalogVersion) || !Array.isArray(value.programs) ||
      !value.programs.length || value.programs.length > 500 || !value.programs.every(validMortgageProgram)) return false;
  return new Set(value.programs.map((program) => program.id)).size === value.programs.length;
}

export const defaultMortgageSettings: MortgageSettings = {
  programs: mortgagePrograms,
  sheetDate: mortgageSheetDate,
  catalogVersion,
};

// Add the verified public products once to older saved catalogs. Later admin
// removals and edits remain intact once the upgraded catalog is saved.
export function upgradeMortgageSettings(settings: MortgageSettings): MortgageSettings {
  // Older uploads do not distinguish title registration from the property market.
  const defaults = new Map(mortgagePrograms.map(p=>[p.id,p]));
  settings = {...settings, programs:settings.programs.map(p=>{
    const original=defaults.get(p.id);
    return !p.market && original?.market && p.source && original.source===p.source && original.bank===p.bank
      ? {...p,market:original.market} : p;
  })};
  if ((settings.catalogVersion ?? 0) >= catalogVersion) return settings;
  const addedIds = new Set([
    "ofb-nadezhnaya", "asaka-siz", "asaka-orzu", "ipoteka-imkoniyat", "infin-nrg",
    "hamkor-new-build", "ipoteka-maqul", "ipak-ipoteka-24",
  ]);
  const ids = new Set(settings.programs.map((program) => program.id));
  const programs = settings.programs.map((program) => {
    if (program.id !== "ofb-nadezhnaya") return program;
    return { ...program, tariffs: program.tariffs.map((tariff) => {
      const rule = tariff.registered;
      return rule.base === "refinance" && rule.threshold === 480e6 && rule.excess === 24
        ? { ...tariff, registered: { ...rule, base: 20 } } : tariff;
    }) };
  });
  for (const program of mortgagePrograms) {
    if (addedIds.has(program.id) && !ids.has(program.id)) programs.push(program);
  }
  return { ...settings, programs, catalogVersion };
}

export function formatSheetDate(date: string) {
  const [year, month, day] = date.split("-");
  return year && month && day ? day + "." + month + "." + year : date;
}
