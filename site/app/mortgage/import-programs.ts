import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { validSettings, type MortgageSettings } from "./program-settings";
import type { MortgageProgram, RateRule } from "./programs";

export const templateHeaders = [
  "ID", "Банк", "Программа", "Тип", "Застройщик", "Макс. кредит", "Макс. срок, мес",
  "Первый взнос, %", "Ставка до кадастра, %", "Ставка после кадастра, %", "Ссылка",
  "Порог кредита", "Ставка до кадастра сверх порога, %", "Ставка после кадастра сверх порога, %",
];

export const templateCsv = "\uFEFF" + templateHeaders.join(";") + "\r\n" +
  "example-bank;Пример банка;Пример программы;Жильё;;1000000000;240;30;20;18;;;;\r\n";

export function createMortgageTemplateXlsx(): Uint8Array {
  const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const cells = templateHeaders.map((header, index) =>
    `<c r="${String.fromCharCode(65 + index)}1" t="inlineStr"><is><t>${escapeXml(header)}</t></is></c>`
  ).join("");
  const files: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Условия банков" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="14" width="28" customWidth="1"/></cols><sheetData><row r="1">${cells}</row></sheetData></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)])));
}

function csvRows(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === delimiter) { row.push(cell); cell = ""; }
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
      row = []; cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("В CSV не закрыта кавычка.");
  row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

function xml(text: string) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Не удалось прочитать таблицу Excel.");
  return doc;
}

function xlsxRows(bytes: Uint8Array): string[][] {
  const unpack = (names: string[]) => unzipSync(bytes, {
    filter: (file) => {
      if (!names.includes(file.name)) return false;
      if (file.originalSize > 10 * 1024 * 1024) throw new Error("Лист Excel слишком большой.");
      return true;
    },
  });
  const meta = unpack(["xl/workbook.xml", "xl/_rels/workbook.xml.rels"]);
  if (!meta["xl/workbook.xml"] || !meta["xl/_rels/workbook.xml.rels"]) throw new Error("Файл не похож на XLSX.");
  const workbook = xml(strFromU8(meta["xl/workbook.xml"]));
  const sheet = workbook.getElementsByTagName("sheet")[0];
  const relId = sheet?.getAttribute("r:id");
  const rels = xml(strFromU8(meta["xl/_rels/workbook.xml.rels"]));
  const rel = Array.from(rels.getElementsByTagName("Relationship")).find((item) => item.getAttribute("Id") === relId);
  const target = rel?.getAttribute("Target");
  if (!target) throw new Error("Не найден первый лист Excel.");
  const path = new URL(target, "https://local.invalid/xl/workbook.xml").pathname.slice(1);
  if (!/^xl\/worksheets\/[^/]+\.xml$/.test(path)) throw new Error("Некорректный путь листа Excel.");
  const files = unpack([path, "xl/sharedStrings.xml"]);
  if (!files[path]) throw new Error("Не найден первый лист Excel.");
  const shared = files["xl/sharedStrings.xml"]
    ? Array.from(xml(strFromU8(files["xl/sharedStrings.xml"])).getElementsByTagName("si"))
      .map((item) => Array.from(item.getElementsByTagName("t")).map((t) => t.textContent ?? "").join(""))
    : [];
  const rows = Array.from(xml(strFromU8(files[path])).getElementsByTagName("row"));
  if (rows.length > 501) throw new Error("В таблице должно быть не больше 500 строк данных.");
  return rows.map((row) => {
    const result: string[] = [];
    for (const cell of Array.from(row.getElementsByTagName("c"))) {
      const letters = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0] ?? "";
      const column = Array.from(letters).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      if (column < 0 || column >= 32) continue;
      const raw = cell.getElementsByTagName("v")[0]?.textContent ?? "";
      const type = cell.getAttribute("t");
      result[column] = type === "s" ? shared[Number(raw)] ?? ""
        : type === "inlineStr" ? Array.from(cell.getElementsByTagName("t")).map((t) => t.textContent ?? "").join("")
          : raw;
    }
    return result;
  });
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, "");
function numberCell(value: string | undefined, required = false): number | undefined {
  const text = (value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!text && !required) return undefined;
  const n = text ? Number(text) : NaN;
  if (!Number.isFinite(n) || n < 0) throw new Error("В таблице есть некорректное число.");
  return n;
}
function rateCell(value: string | undefined): RateRule["base"] {
  const text = (value ?? "").trim().toLowerCase();
  if (text === "cbu+2.5" || text === "ставка цб+2,5") return "cbu+2.5";
  if (text === "refinance" || text === "рефинансирование") return "refinance";
  return numberCell(text, true)!;
}

function programsFromRows(rows: string[][]): MortgageProgram[] {
  const clean = rows.filter((row) => row.some((v) => v?.trim()));
  if (clean.length < 2 || clean.length > 501) throw new Error("Нужны заголовки и от 1 до 500 строк данных.");
  const headers = clean[0].map(normalize);
  const columns = templateHeaders.map((header) => headers.indexOf(normalize(header)));
  if (columns.slice(0, 4).some((i) => i < 0) || columns.slice(7, 10).some((i) => i < 0))
    throw new Error("Не найдены обязательные столбцы. Скачайте шаблон CSV.");
  const grouped = new Map<string, MortgageProgram>();
  for (const row of clean.slice(1)) {
    const c = (i: number) => (columns[i] >= 0 ? row[columns[i]] ?? "" : "").trim();
    const kind = ({ "жилье": "housing", "housing": "housing", "паркинг": "parking", "parking": "parking",
      "коммерция": "commercial", "commercial": "commercial" } as Record<string, MortgageProgram["kind"]>)[c(3).toLowerCase().replace(/ё/g, "е")];
    if (!kind) throw new Error("Тип должен быть «Жильё», «Паркинг» или «Коммерция».");
    const threshold = numberCell(c(11));
    const before: RateRule = { base: rateCell(c(8)) };
    const after: RateRule = { base: rateCell(c(9)) };
    if (threshold) {
      before.threshold = threshold; before.excess = numberCell(c(12), true);
      after.threshold = threshold; after.excess = numberCell(c(13), true);
    }
    const program: MortgageProgram = grouped.get(c(0)) ?? {
      id: c(0), bank: c(1), name: c(2), kind, developer: c(4) || undefined,
      maxLoan: numberCell(c(5)) ?? null, maxMonths: numberCell(c(6)) ?? null,
      source: c(10) || undefined, tariffs: [],
    };
    program.tariffs.push({ minDown: numberCell(c(7), true)!, construction: before, registered: after });
    grouped.set(program.id, program);
  }
  return [...grouped.values()];
}

export async function importMortgageFile(file: File, sheetDate: string): Promise<MortgageProgram[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Файл должен быть меньше 5 МБ.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  let programs: unknown;
  if (ext === "json") {
    const parsed: unknown = JSON.parse(await file.text());
    programs = Array.isArray(parsed) ? parsed : typeof parsed === "object" && parsed !== null && "programs" in parsed ? parsed.programs : null;
  } else if (ext === "csv") programs = programsFromRows(csvRows((await file.text()).replace(/^\uFEFF/, "")));
  else if (ext === "xlsx") programs = programsFromRows(xlsxRows(new Uint8Array(await file.arrayBuffer())));
  else throw new Error("Выберите XLSX, CSV или JSON.");
  if (!validSettings({ programs, sheetDate })) throw new Error("Проверьте ID, ставки, сроки и суммы в таблице.");
  return programs as MortgageProgram[];
}
