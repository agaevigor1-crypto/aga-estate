import { strFromU8, unzipSync } from "fflate";
import type { MortgageProgram } from "../../mortgage/programs";

function columnIndex(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "A";
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function cleanXmlText(value: string) {
  return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
}

function readWorkbook(bytes: Uint8Array) {
  const files = unzipSync(bytes, { filter: (file) => file.name === "xl/sharedStrings.xml" || file.name === "xl/worksheets/sheet1.xml" });
  const sheet = files["xl/worksheets/sheet1.xml"];
  if (!sheet) throw new Error("В книге не найден первый лист.");
  const sharedXml = files["xl/sharedStrings.xml"] ? strFromU8(files["xl/sharedStrings.xml"]) : "";
  const shared = [...sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((match) => cleanXmlText(match[1]));
  return [...strFromU8(sheet).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((match) => {
    const values: string[] = [];
    for (const cell of match[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = cell[1].match(/\br="([^"]+)"/)?.[1] ?? "A1";
      const raw = cell[2].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? [...cell[2].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((part) => part[1]).join("");
      const decoded = cleanXmlText(raw);
      values[columnIndex(ref)] = /\bt="s"/.test(cell[1]) ? shared[Number(decoded)] ?? "" : decoded;
    }
    return values;
  }).filter((row) => row.some(Boolean));
}

function number(value: string) {
  const normalized = value.replace(/\s/g, "").replace(/,/g, ".").replace(/[^\d.\-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function parseMortgageWorkbook(file: File): Promise<MortgageProgram[]> {
  if (!/\.xlsx$/i.test(file.name) || file.size > 8 * 1024 * 1024) throw new Error("Выберите файл XLSX размером до 8 МБ.");
  const rows = readWorkbook(new Uint8Array(await file.arrayBuffer()));
  const headers = rows[0].map((cell) => cell.toLocaleLowerCase("ru").replace(/ё/g, "е"));
  const find = (pattern: RegExp) => headers.findIndex((header) => pattern.test(header));
  const columns = {
    bank: find(/банк/), name: find(/программ|наимен/), kind: find(/тип|категор|вид кредит/),
    limit: find(/лимит|максимальн.*сумм/), months: find(/срок.*(?:мес|год|лет)|(?:мес|год|лет).*срок/),
    down: find(/первоначальн|взнос/), rates: find(/ставк|услови|процент/),
  };
  if (columns.bank < 0 || columns.name < 0 || columns.rates < 0) {
    throw new Error("В первой строке нужны столбцы: Банк, Программа и Ставка/условия.");
  }
  const programs = rows.slice(1).flatMap((row, index) => {
    const get = (column: number) => column >= 0 ? String(row[column] ?? "").trim() : "";
    const bank = get(columns.bank); const name = get(columns.name); const rates = get(columns.rates);
    if (!bank && !name && !rates) return [];
    const rawMonths = number(get(columns.months));
    const months = rawMonths > 0 ? Math.round(rawMonths > 30 ? rawMonths : rawMonths * 12) : 240;
    return [{
      id: `${bank}-${name}-${index}`.toLocaleLowerCase("ru").replace(/[^a-zа-я0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100),
      bank: bank.slice(0, 100), name: name.slice(0, 160), kind: (get(columns.kind) || "Жильё").slice(0, 100),
      limit: Math.max(0, number(get(columns.limit))), maxMonths: months, exampleMonths: months,
      downPercent: Math.max(0, Math.min(100, number(get(columns.down)))), rates: rates.slice(0, 1000),
    } satisfies MortgageProgram];
  });
  if (!programs.length || programs.some((program) => !program.bank || !program.name || !program.rates)) {
    throw new Error("Проверьте строки: у каждой программы должны быть заполнены банк, программа и условия.");
  }
  if (programs.length > 300) throw new Error("В файле должно быть не больше 300 программ.");
  return programs;
}
