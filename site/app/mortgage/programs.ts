export const mortgageSheetDate = "2026-12-15";

export type MortgageProgram = {
  id: string; bank: string; name: string; kind: string; limit: number;
  maxMonths: number; exampleMonths: number; downPercent: number; rates: string;
  ratePlans?: MortgageRatePlan[];
};

export type MortgageRateSegment = { loanUpTo: number; rate: number; months: number };
export type MortgageRatePlan = { id: string; downPercent: number; months: number; label: string; segments: MortgageRateSegment[] };

export const mortgagePrograms: MortgageProgram[] = [
  { id: "ofb-nrg", bank: "OFB", name: "NRG BI", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра: первые 480 млн под 18%, остаток — 21%. В книге также есть вариант 16,7% / 21%.", ratePlans: [
    { id: "standard", downPercent: 30, months: 240, label: "Основной сценарий", segments: [{ loanUpTo: 480e6, rate: 18, months: 240 }, { loanUpTo: 2e9, rate: 21, months: 240 }] },
    { id: "alternate", downPercent: 30, months: 216, label: "Вариант из отдельного листа", segments: [{ loanUpTo: 420e6, rate: 16.7, months: 216 }, { loanUpTo: 2e9, rate: 21, months: 216 }] },
  ] },
  { id: "asaka-siz", bank: "Asakabank", name: "Siz uchun (New)", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра 20%, после кадастра 16,5–21,5%." },
  { id: "asaka-orzu", bank: "Asakabank", name: "Orzudagi uy", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "По таблице: взнос 30% — 17% до 420 млн и 15,55% на остаток; взнос 50% — 15,5%.", ratePlans: [
    { id: "down30", downPercent: 30, months: 240, label: "Взнос 30%", segments: [{ loanUpTo: 2e9, rate: 17, months: 240 }] },
    { id: "down50", downPercent: 50, months: 240, label: "Взнос 50%", segments: [{ loanUpTo: 420e6, rate: 15.5, months: 240 }, { loanUpTo: 2e9, rate: 15.5, months: 120 }] },
  ] },
  { id: "ipoteka-imkoniyat", bank: "Ipoteka-bank", name: "Imkoniyat", kind: "Жильё", limit: 1.7e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра: первые 420 млн под 18%, остаток — 23%.", ratePlans: [
    { id: "down30", downPercent: 30, months: 232, label: "Взнос 30%", segments: [{ loanUpTo: 420e6, rate: 18, months: 232 }, { loanUpTo: 1.7e9, rate: 23, months: 232 }] },
  ] },
  { id: "infin-nrg", bank: "InfinBank", name: "Ipoteka NRG", kind: "Жильё", limit: 1.5e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра: первые 420 млн под 16,99%, остаток — 22%.", ratePlans: [
    { id: "down30", downPercent: 30, months: 232, label: "Взнос 30%", segments: [{ loanUpTo: 420e6, rate: 16.99, months: 232 }, { loanUpTo: 1.5e9, rate: 22, months: 232 }] },
  ] },
  { id: "ofb-parking", bank: "OFB", name: "Паркинг / кладовка", kind: "Паркинг и кладовые", limit: 200e6, maxMonths: 60, exampleMonths: 36, downPercent: 50, rates: "Ставка зависит от первоначального взноса и срока. Выберите сценарий из таблицы.", ratePlans: [
    ...[60, 50, 40, 30, 25].flatMap((downPercent, row) => [12, 18, 24, 36, 48, 60].map((months, column) => ({
      id: `down${downPercent}-term${months}`, downPercent, months, label: `Взнос ${downPercent}% · ${months} мес.`,
      segments: [{ loanUpTo: 200e6, rate: [[0, 0, 0, 0, 15, 17], [0, 0, 0, 0, 15.5, 17.5], [0, 0, 0, 0, 16, 18], [0, 0, 0, 0, 16.5, 18.5], [0, 0, 0, 0, 17, 19]][row][column], months }],
    }))),
  ] },
  { id: "asaka-harakat", bank: "Asakabank", name: "Harakat", kind: "Коммерция", limit: 10e9, maxMonths: 36, exampleMonths: 36, downPercent: 35, rates: "0% на срок до 36 месяцев. Предельная сумма зависит от первоначального взноса.", ratePlans: [
    ...[30, 35, 40].flatMap((downPercent) => [12, 24, 36].filter((months) => months <= (downPercent < 35 ? 24 : 36)).map((months) => ({
      id: `down${downPercent}-term${months}`, downPercent, months, label: `Взнос ${downPercent}% · ${months} мес.`, segments: [{ loanUpTo: downPercent >= 40 ? 10e9 : 6e9, rate: 0, months }],
    }))),
  ] },
  { id: "ipak-business", bank: "Ipak Yo‘li", name: "Business Ipoteka 1", kind: "Коммерция", limit: 10e9, maxMonths: 120, exampleMonths: 60, downPercent: 30, rates: "Ставка зависит от взноса и срока: 7–16% по сетке условий.", ratePlans: [
    ...[30, 40, 50].flatMap((downPercent, row) => [60, 84, 120].map((months, column) => ({
      id: `down${downPercent}-term${months}`, downPercent, months, label: `Взнос ${downPercent}% · ${months} мес.`, segments: [{ loanUpTo: 10e9, rate: [[7, 13, 16], [3, 10, 15], [0, 5, 12]][row][column], months }],
    }))),
  ] },
];
