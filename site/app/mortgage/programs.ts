export const mortgageSheetDate = "2026-12-18";

export type RateRule = {
  base: number | "cbu+2.5" | "refinance";
  threshold?: number;
  excess?: number;
  confirmExcess?: boolean;
  baseMonths?: number;
  excessMonths?: number;
};

export type MortgageTariff = {
  minDown: number;
  minDownExclusive?: boolean;
  incomeTypes?: ("confirmed" | "self-employed" | "unverified")[];
  months?: number;
  maxLoan?: number;
  construction: RateRule;
  registered: RateRule;
};

export type MortgageProgram = {
  id: string;
  bank: string;
  market?: "primary" | "secondary" | "both";
  apr?: number;
  fees?: number;
  insurance?: number;
  subsidy?: boolean;
  checkedAt?: string;
  hidden?: boolean;
  sponsored?: boolean;
  partnerId?: string;
  name: string;
  kind: "housing" | "parking" | "commercial";
  developer?: string;
  minLoan?: number;
  maxLoan: number | null;
  maxMonths: number | null;
  minMonths?: number;
  validUntil?: string;
  incomeTypes?: ("confirmed" | "self-employed" | "unverified")[];
  minDownAboveThreshold?: number;
  threshold?: number;
  incomeRules?: { unverifiedMaxLoan: number; unverifiedMinDown: number; selfEmployedMinDownAbove: number };
  selfEmployedMinDown?: number;
  selfEmployedRate?: number;
  requiresCoBorrower?: boolean;
  phases?: ("construction" | "registered")[];
  archived?: boolean;
  archiveUntil?: string;
  userProvided?: boolean;
  maxDownExclusive?: number;
  nrg?: boolean;
  termBands?: boolean;
  businessOnly?: boolean;
  source?: string;
  tariffs: MortgageTariff[];
};

const flat = (base: RateRule["base"]): RateRule => ({ base });
const split = (threshold: number, base: RateRule["base"], excess: number): RateRule => ({ threshold, base, excess });
const same = (minDown: number, rate: number, months?: number, maxLoan?: number): MortgageTariff => ({
  minDown, months, maxLoan, construction: flat(rate), registered: flat(rate),
});

const parkingTariffs = [25, 30, 40, 50, 60].flatMap((down, row) =>
  [12, 18, 24, 36, 48, 60].map((months, column) => same(
    down, [[0, 0, 0, 0, 17, 19], [0, 0, 0, 0, 16.5, 18.5],
      [0, 0, 0, 0, 16, 18], [0, 0, 0, 0, 15.5, 17.5], [0, 0, 0, 0, 15, 17]][row][column], months,
  )),
);
const businessTariffs = [30, 40, 50].flatMap((down, row) =>
  [36, 50, 60, 84, 120].map((months, column) => same(down, [[0, 0, 7, 13, 16], [0, 0, 3, 10, 15], [0, 0, 0, 5, 12]][row][column], months)),
);
const harakatTariffs = [30, 35, 40].flatMap((down) =>
  [12, 24, 36].filter((months) => down >= 35 || months <= 24)
    .map((months) => same(down, 0, months, down >= 40 ? 10e9 : 6e9)),
);

const historical = (id: string, bank: string, name: string, down: number, threshold: number,
  maxLoan: number, base: number, excess: number, baseMonths: number, excessMonths: number,
  phases?: MortgageProgram["phases"]): MortgageProgram => {
  const rule = { ...split(threshold, base, excess), baseMonths, excessMonths };
  return { id, bank, name, kind: "housing", maxLoan, maxMonths: baseMonths, archived: true, phases,
    tariffs: [{ minDown: down, construction: rule, registered: rule }] };
};

// Thresholds apply to the loan after the down payment. Split rates apply to
// the respective portions of the loan. Sources are linked in the calculator.
export const mortgagePrograms: MortgageProgram[] = ([
  {
    id: "ofb-nadezhnaya", market: "primary", bank: "OFB", name: "Надёжная ипотека", kind: "housing",
    maxLoan: 1.06e9, maxMonths: 240, threshold: 480e6, minDownAboveThreshold: 25,
    incomeRules: { unverifiedMaxLoan: 480e6, unverifiedMinDown: 25, selfEmployedMinDownAbove: 30 },
    source: "https://www.ofb.uz/ru/kredity/nadezhnaya-ipoteka",
    tariffs: [{ minDown: 15, construction: split(480e6, 20, 24), registered: split(480e6, 20, 24) }],
  },
  {
    id: "asaka-siz", market: "primary", bank: "Asakabank", name: "Siz uchun", kind: "housing", developer: "NRG-BI", nrg: true,
    maxLoan: 2e9, maxMonths: 240, threshold: 420e6,
    source: "https://nrg-bi.uz/uz-ru/promotion/ipoteka-siz-uchun-ot-nrg-bi-i-asaka-bank-s-novymi-usloviyami",
    tariffs: [{ minDown: 15, construction: flat(20), registered: { ...split(420e6, 16.5, 21.5), confirmExcess: true } }],
  },
  {
    id: "asaka-orzu", market: "primary", bank: "Asakabank", name: "Orzudagi uy", kind: "housing", developer: "NRG-BI", nrg: true, validUntil: "2026-12-31",
    maxLoan: 2e9, maxMonths: 240, phases: ["construction"],
    source: "https://nrg-bi.uz/uz-ru/promotion/ipoteka-orzudagi-uy-ot-nrg-bi-i-asaka-bank-s-novymi-usloviyami",
    tariffs: [same(30, 17), same(50, 15.5)],
  },
  {
    id: "user-nrg-30", market: "primary", bank: "Банк не указан", name: "NRG-BI · 30% / 17,5%", kind: "housing",
    developer: "NRG-BI", nrg: true, maxLoan: null, maxMonths: null, userProvided: true, maxDownExclusive: 50,
    tariffs: [same(30, 17.5)],
  },
  {
    id: "ipoteka-imkoniyat", market: "primary", bank: "Ipoteka-bank", name: "Imkoniyat · Maftun Makon", kind: "housing", developer: "BI Group", nrg: true,
    minLoan: 50e6, maxLoan: 1.7e9, maxMonths: 240, threshold: 480e6,
    selfEmployedMinDown: 30, selfEmployedRate: 23, requiresCoBorrower: true,
    source: "https://www.ipotekabank.uz/ru/crediting/mortgage/imkoniyat/maftun-makon/",
    tariffs: [{ minDown: 15, construction: split(480e6, 20, 23), registered: split(480e6, 18, 23) }],
  },
  {
    id: "infin-nrg", market: "primary", bank: "InfinBank", name: "Ипотека с NRG", kind: "housing", developer: "NRG-BI", nrg: true,
    maxLoan: 1.5e9, maxMonths: 240, threshold: 420e6,
    source: "https://www.infinbank.com/ru/private/credits/nrg_mortgage/",
    tariffs: [{ minDown: 20, construction: flat(20), registered: split(420e6, "cbu+2.5", 20) }],
  },
  {
    id: "ofb-parking", bank: "OFB", name: "Паркинг / кладовка NRG-BI", kind: "parking", developer: "NRG-BI", nrg: true,
    maxLoan: 200e6, maxMonths: 60,
    source: "https://www.ofb.uz/kreditlar/omborxonalar-va-avtoturargohlarni-sotib-olish-uchun-ipoteka",
    tariffs: parkingTariffs,
  },
  {
    id: "ofb-parking-standard", bank: "OFB", name: "Паркинг / кладовка · стандарт", kind: "parking",
    maxLoan: 200e6, maxMonths: 60,
    source: "https://www.ofb.uz/kreditlar/omborxonalar-va-avtoturargohlarni-sotib-olish-uchun-ipoteka",
    tariffs: [same(0, 24)],
  },
  {
    id: "asaka-harakat", bank: "Asakabank", name: "Harakat", kind: "commercial", developer: "NRG-BI", nrg: true, archived: true, archiveUntil: "31.10.2026",
    source: "https://nrg-bi.uz/uz-ru/promotion/harakat",
    maxLoan: 10e9, maxMonths: 36, tariffs: harakatTariffs,
  },
  {
    id: "ipak-business", bank: "Ipak Yo‘li", name: "Biznes Imkoniyat", kind: "commercial", developer: "NRG-BI", nrg: true, termBands: true, businessOnly: true,
    source: "https://ru.ipakyulibank.uz/legal/credit/biznes-ipoteka-nrg-bi",
    maxLoan: 10e9, maxMonths: 120, tariffs: businessTariffs,
  },
  {
    id: "hamkor-new-build", market: "primary", bank: "Hamkorbank", name: "Ипотека на новостройку", kind: "housing",
    maxLoan: 1e9, maxMonths: 240, termBands: true,
    incomeRules: { unverifiedMaxLoan: 1e9, unverifiedMinDown: 20, selfEmployedMinDownAbove: 20 },
    selfEmployedMinDown: 20,
    source: "https://hamkorbank.uz/physical/mortgage/mortgage-new-build/",
    tariffs: [
      { ...same(15, 16.88, 240, 480e6), incomeTypes: ["confirmed"] },
      { ...same(20, 16.77, 240, 480e6), minDownExclusive: true, incomeTypes: ["confirmed"] },
      { ...same(20, 16.99, 240, 1e9), incomeTypes: ["self-employed", "unverified"] },
    ],
  },
  {
    id: "ipoteka-maqul", market: "both", bank: "Ipoteka-bank", name: "Маъқул", kind: "housing",
    minLoan: 50e6, maxLoan: 800e6, minMonths: 120, maxMonths: 240,
    incomeTypes: ["confirmed"], termBands: true,
    source: "https://www.ipotekabank.uz/ru/crediting/mortgage/maqul/",
    tariffs: [same(26, 21.5, 240)],
  },
  {
    id: "ipak-ipoteka-24", market: "both", bank: "Ipak Yo‘li", name: "Ипотека 24", kind: "housing",
    maxLoan: 1.5e9, maxMonths: 120, termBands: true,
    incomeRules: { unverifiedMaxLoan: 1.5e9, unverifiedMinDown: 25, selfEmployedMinDownAbove: 25 },
    incomeTypes: ["confirmed", "unverified"],
    source: "https://ru.ipakyulibank.uz/physical/kredity/ipoteka/ipoteka-24",
    tariffs: [
      { ...same(20, 22.9, 84), incomeTypes: ["confirmed"] },
      { ...same(40, 21.9, 84), incomeTypes: ["confirmed"] },
      { ...same(20, 23.9, 120), incomeTypes: ["confirmed"] },
      { ...same(25, 23.9, 84), incomeTypes: ["unverified"] },
      { ...same(25, 24.9, 120), incomeTypes: ["unverified"] },
    ],
  },
  // Saved workbook scenarios. They remain opt-in until the bank confirms current terms.
  historical("archive-ofb-nrg", "OFB", "NRG BI · 18% / 21%", 30, 480e6, 2e9, 18, 21, 240, 240, ["construction"]),
  historical("archive-ofb-nrg-alt", "OFB", "NRG BI · 16,7% / 21%", 30, 420e6, 2e9, 16.7, 21, 216, 216),
  historical("archive-asaka-base", "Asakabank", "Siz uchun · 20% / 20%", 30, 420e6, 1.26e9, 20, 20, 240, 120),
  historical("archive-asaka-165", "Asakabank", "Siz uchun · 16,5% / 21,5%", 30, 420e6, 1.26e9, 16.5, 21.5, 220, 100),
  historical("archive-asaka-18", "Asakabank", "Siz uchun · 18% / 23%", 50, 420e6, 900e6, 18, 23, 240, 240),
  historical("archive-ipoteka-20", "Ipoteka-bank", "Imkoniyat · 20% / 23%", 30, 420e6, 1.7e9, 20, 23, 240, 240),
  historical("archive-ipoteka-18", "Ipoteka-bank", "Imkoniyat · 18% / 23%", 30, 420e6, 1.7e9, 18, 23, 232, 232),
  historical("archive-infin-20", "InfinBank", "NRG · 20% / 20%", 30, 420e6, 1.26e9, 20, 20, 240, 240),
  historical("archive-infin-1699", "InfinBank", "NRG · 16,99% / 22%", 30, 420e6, 1.5e9, 16.99, 22, 232, 232),
] satisfies MortgageProgram[]).map((program) => program.id.startsWith("archive-ofb-nrg") || program.id.startsWith("archive-infin") ||
  program.id.startsWith("archive-asaka") ? { ...program, nrg: true } : program);
