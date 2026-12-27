type PricedListing = { price: number; area: number; ageBand: string | null };

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2);
}

// Насколько объявления за последние 7 дней сдвинули медиану $/м², в процентах.
// Снятые с публикации объявления и правки цен не учитываются: их история не хранится.
// null — сравнивать не с чем: меньше трёх более старых объявлений с известной датой.
export function weeklyTrend(list: PricedListing[]): number | null {
  const meter = (items: PricedListing[]) => median(items.map(p => p.price / p.area));
  const before = list.filter(p => p.ageBand !== null && p.ageBand !== "week");
  if (before.length < 3) return null;
  const previous = meter(before);
  return Math.round(((meter(list) - previous) / previous) * 100);
}
