import { strFromU8, unzipSync } from "fflate";
import { mortgagePrograms as defaults, type MortgageProgram, type MortgageRatePlan } from "../../mortgage/programs";

type Sheet = { name: string; cells: Map<string, string> };

function clean(value: string) {
  return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
}

function cellNumber(sheet: Sheet, ref: string) {
  const value = (sheet.cells.get(ref) ?? "").replace(/\s/g, "").replace(/,/g, ".").replace(/[^\d.\-]/g, "");
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function percent(value: string) {
  const match = value.replace(/,/g, ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const valueNumber = Number(match[0]);
  return value.includes("%") || valueNumber > 1 ? valueNumber : valueNumber * 100;
}

function colName(index: number) {
  let value = index + 1; let result = "";
  while (value > 0) { const remainder = (value - 1) % 26; result = String.fromCharCode(65 + remainder) + result; value = Math.floor((value - 1) / 26); }
  return result;
}

function readSheet(xml: string, shared: string[], name: string): Sheet {
  const cells = new Map<string, string>();
  for (const match of xml.matchAll(/<c\b([^>]*?)(?:>([\s\S]*?)<\/c>|\s*\/>)/g)) {
    const ref = match[1].match(/\br="([^"]+)"/)?.[1];
    if (!ref) continue;
    const raw = match[2]?.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      ?? [...(match[2] ?? "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((item) => item[1]).join("");
    const text = clean(raw ?? "");
    cells.set(ref, /\bt="s"/.test(match[1]) ? shared[Number(text)] ?? "" : text);
  }
  return { name, cells };
}

function readSheets(bytes: Uint8Array): Sheet[] {
  const files = unzipSync(bytes);
  const shared = files["xl/sharedStrings.xml"]
    ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((item) => clean(item[1])) : [];
  const workbook = files["xl/workbook.xml"] ? strFromU8(files["xl/workbook.xml"]) : "";
  const relations = files["xl/_rels/workbook.xml.rels"] ? strFromU8(files["xl/_rels/workbook.xml.rels"]) : "";
  const targets = new Map([...relations.matchAll(/<Relationship\b([^>]+)\/?\s*>/g)].map((item) => [
    item[1].match(/\bId="([^"]+)"/)?.[1] ?? "",
    item[1].match(/\bTarget="([^"]+)"/)?.[1] ?? "",
  ]));
  const sheets: Sheet[] = [];
  for (const match of workbook.matchAll(/<sheet\b([^>]+)\/?\s*>/g)) {
    const name = match[1].match(/\bname="([^"]+)"/)?.[1] ?? "Sheet";
    const id = match[1].match(/\br:id="([^"]+)"/)?.[1] ?? "";
    const target = targets.get(id);
    if (!target) continue;
    const path = target.startsWith("/") ? target.slice(1) : target.startsWith("xl/") ? target : `xl/${target}`;
    const data = files[path];
    if (data) sheets.push(readSheet(strFromU8(data), shared, name));
  }
  return sheets;
}

function identifyProgram(bank: string, name: string, sheetName = ""): MortgageProgram["id"] | null {
  const value = `${bank} ${name} ${sheetName}`.toLocaleLowerCase("ru").replace(/ё/g, "е");
  if (/паркинг|кладовк/.test(value)) return "ofb-parking";
  if (/harakat/.test(value)) return "asaka-harakat";
  if (/ipak|business/.test(value)) return "ipak-business";
  if (/orzudagi/.test(value)) return "asaka-orzu";
  if (/infin/.test(value)) return "infin-nrg";
  if (/ipoteka.bank|ipoteka-bank/.test(value)) return "ipoteka-imkoniyat";
  if (/ofb|nrg bi/.test(value)) return "ofb-nrg";
  if (/asaka/.test(value)) return "asaka-siz";
  return null;
}

function rateFromCell(sheet: Sheet, ref: string) { return percent(sheet.cells.get(ref) ?? ""); }

function extractPlans(sheet: Sheet, programId: string, defaultDown: number): MortgageRatePlan[] {
  const plans: MortgageRatePlan[] = [];
  const title = sheet.name.toLocaleLowerCase("ru");
  const details = [...sheet.cells.values()].join(" ").toLocaleLowerCase("ru");

  if (programId === "ofb-parking") {
    for (let row = 4; row <= 8; row++) {
      const down = Math.round(cellNumber(sheet, `E${row}`) * 100);
      if (!down) continue;
      for (let col = 6; col <= 11; col++) {
        const months = cellNumber(sheet, `${colName(col - 1)}3`);
        const rate = rateFromCell(sheet, `${colName(col - 1)}${row}`);
        if (!months || rate <= 0 || !sheet.cells.has(`${colName(col - 1)}${row}`)) continue;
        plans.push({ id: `down${down}-term${months}`, downPercent: down, months, label: `Взнос ${down}% · ${months} мес.`, segments: [{ loanUpTo: cellNumber(sheet, "B3") || 200e6, rate, months }] });
      }
    }
    return plans;
  }

  if (programId === "ipak-business") {
    for (let col = 7; col <= 9; col++) {
      const down = Math.round(cellNumber(sheet, `${colName(col - 1)}3`) * 100);
      if (!down) continue;
      for (let row = 4; row <= 8; row++) {
        const months = cellNumber(sheet, `F${row}`);
        if (!months) continue;
        const rate = rateFromCell(sheet, `${colName(col - 1)}${row}`);
        if (rate <= 0) continue;
        plans.push({ id: `down${down}-term${months}`, downPercent: down, months, label: `Взнос ${down}% · ${months} мес.`, segments: [{ loanUpTo: cellNumber(sheet, "B3") || 10e9, rate, months }] });
      }
    }
    return plans;
  }

  if (programId === "asaka-orzu" && /orzudagi/.test(title + details)) {
    for (const row of [2, 3]) {
      const down = Math.round(cellNumber(sheet, `I${row}`) * 100);
      const rate = rateFromCell(sheet, `J${row}`);
      if (!down || !rate) continue;
      const months = cellNumber(sheet, "I14") || 240;
      plans.push({ id: `down${down}-term${months}`, downPercent: down, months, label: `Взнос ${down}%`, segments: [{ loanUpTo: cellNumber(sheet, "E12") || 420e6, rate, months }, { loanUpTo: (cellNumber(sheet, "E12") || 420e6) + (cellNumber(sheet, "E14") || 480e6), rate, months: cellNumber(sheet, "J14") || months }] });
    }
    const summaryDown = Math.round(cellNumber(sheet, "B6") * 100);
    const summaryRate = rateFromCell(sheet, "B12");
    const summaryMonths = cellNumber(sheet, "B9");
    if (summaryDown && summaryRate > 0 && summaryMonths > 0) {
      plans.push({ id: `down${summaryDown}-term${summaryMonths}-summary`, downPercent: summaryDown, months: summaryMonths,
        label: `${sheet.name} · ${summaryDown}%`, segments: [{ loanUpTo: cellNumber(sheet, "B3") || 2e9, rate: summaryRate, months: summaryMonths }] });
    }
    if (plans.length) return plans;
  }

  if (programId === "asaka-harakat" && /harakat/.test(title + details)) {
    const cap30to39 = details.match(/30%\s*до\s*39%[\s\S]{0,60}?до\s*([\d.]+)\s*млрд/)?.[1];
    const cap40 = details.match(/40%[\s\S]{0,60}?до\s*([\d.]+)\s*млрд/)?.[1];
    const limits = [...details.matchAll(/(?:взнос|пв)\s*от\s*(\d+)%[\s\S]{0,35}?до\s*(\d+)\s*месяц/g)]
      .map((match) => ({ minimumDown: Number(match[1]), months: Number(match[2]) }));
    const rates = cellNumber(sheet, "B10");
    for (const down of [30, 35, 40]) {
      const cap = Number(down >= 40 ? cap40 : cap30to39) * 1e9;
      if (!(cap > 0)) continue;
      for (const rule of limits) {
        if (down < rule.minimumDown) continue;
        plans.push({ id: `down${down}-term${rule.months}`, downPercent: down, months: rule.months,
          label: `Взнос ${down}% · ${rule.months} мес.`, segments: [{ loanUpTo: cap, rate: rates, months: rule.months }] });
      }
    }
    return plans;
  }

  const firstCap = cellNumber(sheet, "E12");
  const secondCap = cellNumber(sheet, "E14");
  const firstRate = rateFromCell(sheet, "I12");
  const secondRate = rateFromCell(sheet, "J12");
  const fallbackMonths = cellNumber(sheet, "B16") || cellNumber(sheet, "B9");
  const firstMonths = cellNumber(sheet, "I14") || fallbackMonths;
  const secondMonths = cellNumber(sheet, "J14") || firstMonths;
  const down = Math.round((cellNumber(sheet, "C10") || cellNumber(sheet, "B6") || defaultDown / 100) * 100);
  if (firstCap > 0 && secondCap > 0 && firstRate > 0 && secondRate > 0 && firstMonths > 0 && secondMonths > 0) {
    const totalLimit = firstCap + secondCap;
    const cleanName = sheet.name.replace(/[^a-zA-Zа-яА-Я0-9]+/g, "-").toLocaleLowerCase("ru").slice(0, 50);
    plans.push({ id: `${cleanName}-down${down}`, downPercent: down, months: Math.max(firstMonths, secondMonths), label: sheet.name, segments: [
      { loanUpTo: firstCap, rate: firstRate, months: firstMonths },
      { loanUpTo: totalLimit, rate: secondRate, months: secondMonths },
    ] });
  }
  return plans;
}

function limitFromHeader(header: string, fallback: number) {
  const match = header.replace(/,/g, ".").match(/([\d.]+)\s*(млрд|млн|миллиард|миллион)/i);
  if (!match) return fallback;
  const amount = Number(match[1]);
  return amount * (/млн|миллион/i.test(match[2]) ? 1e6 : 1e9);
}

export async function parseMortgageWorkbook(file: File): Promise<MortgageProgram[]> {
  if (!/\.xlsx$/i.test(file.name) || file.size > 8 * 1024 * 1024) throw new Error("Выберите файл XLSX размером до 8 МБ.");
  const sheets = readSheets(new Uint8Array(await file.arrayBuffer()));
  const master = sheets.find((sheet) => /банк/i.test(sheet.cells.get("A1") ?? ""));
  if (!master) throw new Error("Не найден лист сводной таблицы банков. Загрузите исходную книгу с листом «Банк» и листами программ.");

  const output = new Map(defaults.map((program) => [program.id, { ...program, ratePlans: [...(program.ratePlans ?? [])] } as MortgageProgram]));
  for (let col = 1; col < 16; col += 2) {
    const column = colName(col);
    const bank = master.cells.get(`${column}1`) ?? "";
    const name = master.cells.get(`${column}2`) ?? "";
    if (!bank || !name) continue;
    const id = identifyProgram(bank, name);
    if (!id) continue;
    const program = output.get(id);
    if (!program) continue;
    const header = bank.replace(/\n/g, " ");
    const rowLimit = cellNumber(master, `${column}3`);
    const term = cellNumber(master, `${column}9`);
    const down = cellNumber(master, `${column}6`);
    const rates = [master.cells.get(`${column}12`), master.cells.get(`${colName(col + 1)}12`)].filter(Boolean).join(" · ");
    program.limit = limitFromHeader(header, rowLimit || program.limit);
    if (term > 0) { program.maxMonths = Math.max(program.maxMonths, term); program.exampleMonths = term; }
    if (down > 0) program.downPercent = Math.round(down * 100);
    if (rates) program.rates = `По исходной таблице: ${rates}.`;
  }

  const allPlans = new Map<string, MortgageRatePlan[]>();
  for (const sheet of sheets) {
    const title = [sheet.name, sheet.cells.get("A1"), sheet.cells.get("B1"), sheet.cells.get("A2"), sheet.cells.get("B2")].filter(Boolean).join(" ");
    const id = identifyProgram(title, title, sheet.name);
    if (!id) continue;
    const defaultDown = output.get(id)?.downPercent ?? 30;
    const plans = extractPlans(sheet, id, defaultDown);
    if (plans.length) allPlans.set(id, [...(allPlans.get(id) ?? []), ...plans]);
  }

  for (const [id, plans] of allPlans) {
    const program = output.get(id);
    if (!program) continue;
    const unique = new Map(plans.map((plan) => [`${plan.downPercent}-${plan.months}-${plan.label}`, plan]));
    program.ratePlans = [...unique.values()];
  }
  const result = [...output.values()].filter((program) => sheets.some((sheet) => identifyProgram(sheet.cells.get("B1") ?? "", sheet.cells.get("B2") ?? "", sheet.name) === program.id)
    || /банк/i.test(master.cells.get("A1") ?? ""));
  if (!result.length) throw new Error("В книге не удалось распознать программы банков.");
  return result;
}
