export type Score = {
  property_id: string;
  price: number;
  old_price: number | null;
  unit: number;
  median: number;
  peers: number;
  discount: number;
  drop_pct: number;
};
export type Ad = {
  property_id: string;
  plan: string;
  bumped_at: string | null;
};
export type Feed = { top: number; every: number; leaders: Score[]; ads: Ad[] };
export function arrange<T extends { id: string; price: number }>(
  items: T[],
  feed: Feed | null,
) {
  const available = new Map(items.map((p) => [p.id, p]));
  const leaders: { property: T; score: Score }[] = [];
  const ads = new Map<string, Ad>();
  if (feed) {
    for (const score of feed.leaders) {
      const property = available.get(score.property_id);
      if (
        property &&
        score.price === property.price &&
        leaders.length < feed.top
      ) {
        leaders.push({ property, score });
        available.delete(property.id);
      }
    }
    for (const ad of feed.ads) {
      if (
        ad.plan === "VIP" ||
        !available.has(ad.property_id) ||
        ads.has(ad.property_id)
      )
        continue;
      ads.set(ad.property_id, ad);
    }
  }
  const regular = Array.from(available.values()).filter((p) => !ads.has(p.id));
  const promoted = Array.from(ads.values()).map((a) =>
    available.get(a.property_id)!,
  );
  const every = Math.max(1, feed?.every || 6);
  const rows: T[] = [];
  let n = 0;
  for (const [i, p] of regular.entries()) {
    if (i % every === 0 && n < promoted.length) rows.push(promoted[n++]);
    rows.push(p);
  }
  rows.push(...promoted.slice(n));
  return { leaders, ads, rows };
}
