export const offersSheetDate = "2026-12-15";

type Installment = { discount: number; months: number };
type SpecialOffer = {
  id: string;
  project: string;
  terms: Installment[];
  down: number;
  fixedDown?: boolean;
  selectedUnits?: boolean;
};

const quarter = (discount: number): Installment => ({ discount, months: 3 });
const twoTerms = (short: number, long: number): Installment[] => [quarter(short), { discount: long, months: 6 }];

export const nrgSpecialOffers: SpecialOffer[] = [
  { id: "voha-1", project: "NRG Voha — 1", terms: [{ discount: 25, months: 30 }], down: 30, fixedDown: true },
  { id: "voha-2", project: "NRG Voha — 2", terms: [{ discount: 12, months: 24 }], down: 30 },
  { id: "flagman", project: "Flagman Tashkent", terms: [quarter(12)], down: 30 },
  { id: "maftun-4", project: "NRG Maftun Makon Comfort — 4", terms: [quarter(25)], down: 30, selectedUnits: true },
  { id: "maftun-3", project: "NRG Maftun Makon Comfort — 3", terms: [quarter(25)], down: 30, selectedUnits: true },
  { id: "meros-2", project: "NRG Meros Comfort 2", terms: [quarter(10)], down: 30, selectedUnits: true },
  { id: "zamon-22", project: "NRG Zamon 2-2", terms: [quarter(10)], down: 30 },
  { id: "yangi-1", project: "NRG Yangi Baxt — 1", terms: [quarter(12)], down: 30, selectedUnits: true },
  { id: "maftun-1", project: "NRG Maftun Makon Comfort — 1", terms: [quarter(15)], down: 30, selectedUnits: true },
  { id: "maftun-2", project: "NRG Maftun Makon Comfort — 2", terms: [quarter(15)], down: 30, selectedUnits: true },
  { id: "maftun-business-1", project: "NRG Maftun Makon Business — 1", terms: [quarter(15)], down: 30, selectedUnits: true },
  { id: "sanat-11", project: "Sanat — 1-1", terms: [quarter(10)], down: 30, selectedUnits: true },
  { id: "maftun-5", project: "NRG Maftun Makon Comfort — 5", terms: [quarter(15)], down: 30 },
  { id: "botanika-21", project: "Botanika Saroyi — 2-1", terms: [quarter(10)], down: 30 },
  { id: "yangi-31", project: "NRG Yangi Baxt — 3-1", terms: [quarter(10)], down: 30 },
  { id: "maftun-7", project: "NRG Maftun Makon Comfort — 7", terms: twoTerms(12, 8), down: 30 },
  { id: "maftun-6", project: "NRG Maftun Makon Comfort — 6", terms: twoTerms(12, 8), down: 30 },
  { id: "meros-business", project: "NRG Meros Business", terms: twoTerms(10, 6), down: 30 },
  { id: "maftun-8", project: "NRG Maftun Makon Comfort — 8", terms: twoTerms(12, 8), down: 30 },
];
