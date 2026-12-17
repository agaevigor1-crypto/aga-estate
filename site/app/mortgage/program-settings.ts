import { mortgagePrograms, mortgageSheetDate, type MortgageProgram, type RateRule } from "./programs";

export type MortgageSettings = { programs: MortgageProgram[]; sheetDate: string };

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
      !optionalNumber(value.minLoan) || !optionalNumber(value.threshold, 1) ||
      !optionalNumber(value.minDownAboveThreshold) || !optionalNumber(value.maxDownExclusive) ||
      !optionalNumber(value.selfEmployedMinDown) || !optionalNumber(value.selfEmployedRate) ||
      !Array.isArray(value.tariffs) || !value.tariffs.length || value.tariffs.length > 200) return false;
  if (value.source !== undefined && (typeof value.source !== "string" || !/^https?:\/\/[^\s]+$/i.test(value.source))) return false;
  if (value.phases !== undefined && (!Array.isArray(value.phases) || !value.phases.length ||
      !value.phases.every((phase) => phase === "construction" || phase === "registered"))) return false;
  if (value.incomeRules !== undefined && (!record(value.incomeRules) ||
      !numeric(value.incomeRules.unverifiedMaxLoan, 1) || !numeric(value.incomeRules.unverifiedMinDown) ||
      !numeric(value.incomeRules.selfEmployedMinDownAbove))) return false;
  return value.tariffs.every((tariff) => record(tariff) && numeric(tariff.minDown) &&
    Number(tariff.minDown) < 100 && optionalNumber(tariff.months, 1) &&
    optionalNumber(tariff.maxLoan, 1) && validRule(tariff.construction) && validRule(tariff.registered));
}

export function validSettings(value: unknown): value is MortgageSettings {
  if (!record(value) || typeof value.sheetDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.sheetDate) ||
      !Number.isFinite(Date.parse(value.sheetDate)) || !Array.isArray(value.programs) ||
      !value.programs.length || value.programs.length > 500 || !value.programs.every(validMortgageProgram)) return false;
  return new Set(value.programs.map((program) => program.id)).size === value.programs.length;
}

export const defaultMortgageSettings: MortgageSettings = {
  programs: mortgagePrograms,
  sheetDate: mortgageSheetDate,
};

export function formatSheetDate(date: string) {
  const [year, month, day] = date.split("-");
  return year && month && day ? day + "." + month + "." + year : date;
}
