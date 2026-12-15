export const mortgageSheetDate = "2026-12-15";

export type MortgageProgram = {
  id: string; bank: string; name: string; kind: string; limit: number;
  maxMonths: number; exampleMonths: number; downPercent: number; rates: string;
};

export const mortgagePrograms = [
  { id: "ofb-nrg", bank: "OFB", name: "NRG BI", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра 18–21%, после 16,7–21%." },
  { id: "asaka-siz", bank: "Asakabank", name: "Siz uchun (New)", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра 20%, после 16,5–21,5%." },
  { id: "asaka-orzu", bank: "Asakabank", name: "Orzudagi uy", kind: "Жильё", limit: 2e9, maxMonths: 240, exampleMonths: 240, downPercent: 50, rates: "В таблице: 17% при взносе 30%, 15,5% при взносе 50%." },
  { id: "ipoteka-imkoniyat", bank: "Ipoteka-bank", name: "Imkoniyat", kind: "Жильё", limit: 1.7e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра 20–23%, после 18–23%." },
  { id: "infin-nrg", bank: "InfinBank", name: "Ipoteka NRG", kind: "Жильё", limit: 1.5e9, maxMonths: 240, exampleMonths: 240, downPercent: 30, rates: "До кадастра 20%, после 16,99–22%." },
  { id: "ofb-parking", bank: "OFB", name: "Паркинг / кладовка", kind: "Паркинг и кладовые", limit: 200e6, maxMonths: 60, exampleMonths: 36, downPercent: 50, rates: "Ставка зависит от взноса и срока. В таблице есть отдельная сетка условий." },
  { id: "asaka-harakat", bank: "Asakabank", name: "Harakat", kind: "Коммерция", limit: 10e9, maxMonths: 36, exampleMonths: 36, downPercent: 35, rates: "Пример из таблицы: 0% на 36 мес. при взносе 35%. Лимит зависит от взноса." },
  { id: "ipak-business", bank: "Ipak Yo‘li", name: "Business Ipoteka 1", kind: "Коммерция", limit: 10e9, maxMonths: 120, exampleMonths: 60, downPercent: 30, rates: "Пример из таблицы: 7% на 60 мес. при взносе 30%." },
] as const;
