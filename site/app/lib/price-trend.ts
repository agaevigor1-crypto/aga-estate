type PricedListing = { price: number; area: number; ageBand: string | null };

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2);
}

// Насколько объявления за последние 7 дней сдвинули медиану $/м², в процентах.
// Снятые с публикации объявления и правки цен не учитываются: их история не хранится.
// null — сравнение ничего не говорит о ценах: меньше трёх более старых объявлений
// либо новых больше трети. Так бывает после массовой загрузки, когда меняется состав, а не цены.
export function weeklyTrend(list: PricedListing[]): number | null {
  const meter = (items: PricedListing[]) => median(items.map(p => p.price / p.area));
  const before = list.filter(p => p.ageBand !== null && p.ageBand !== "week");
  const added = list.filter(p => p.ageBand === "week").length;
  if (before.length < 3 || added * 3 > list.length) return null;
  const previous = meter(before);
  return Math.round(((meter(list) - previous) / previous) * 100);
}

export const priceDistricts = [
  ["Мирабадский", "мираб"], ["Яккасарайский", "яккасара"], ["Шайхантахурский", "шайхан"], ["Мирзо-Улугбекский", "улугбек"],
  ["Юнусабадский", "юнусаб"], ["Чиланзарский", "чиланзар"], ["Яшнабадский", "яшнаб"], ["Алмазарский", "алмазар"],
  ["Учтепинский", "учтеп"], ["Сергелийский", "сергел"], ["Янгихаётский", "янгиха"],
] as const;

export type PriceSummary = {
  districts: Record<string, { median: number; count: number; trend: number | null }>;
  complexes: { name: string; median: number; count: number }[];
};

type SummaryListing = PricedListing & { dealType: string; propertyType: string; currency: string; district: string; complex: string };

export function priceSummary(listings: SummaryListing[]): PriceSummary {
  // Только квартиры на продажу в долларах с правдоподобной площадью и ценой.
  const flats = listings.filter(p => p.dealType === "sale" && p.propertyType === "apartment"
    && p.currency === "USD" && p.area >= 15 && p.price >= 5000);
  const meter = (list: PricedListing[]) => median(list.map(p => p.price / p.area));
  const districts: PriceSummary["districts"] = {};
  for (const [name, stem] of priceDistricts) {
    const list = flats.filter(p => p.district.toLowerCase().includes(stem));
    if (list.length >= 3) districts[name] = { median: meter(list), count: list.length, trend: weeklyTrend(list) };
  }
  const groups = new Map<string, SummaryListing[]>();
  for (const flat of flats) {
    const name = flat.complex.trim();
    if (name) groups.set(name, [...(groups.get(name) ?? []), flat]);
  }
  const complexes = [...groups].filter(([, list]) => list.length >= 2)
    .map(([name, list]) => ({ name, median: meter(list), count: list.length }));
  return { districts, complexes };
}
