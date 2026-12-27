import { resolveDealType } from "./deal-type";

export type CategoryRow = { category: string | null; deal_type: string | null; price: number | string | null; currency: string | null };
export type CategoryCount = { type: "apartment" | "newbuild" | "houses" | "commercial"; label: string; sale: number; rent: number };

const labels = { apartment: "Квартиры, вторичка", newbuild: "Новостройки", houses: "Дома и участки", commercial: "Коммерческие" } as const;

/** Считает так же, как каталог: чужая или пустая категория считается квартирой, «аренда» по цене продажи считается продажей. */
export function countCategories(rows: CategoryRow[]): CategoryCount[] {
  const counts = (Object.keys(labels) as CategoryCount["type"][]).map((type) => ({ type, label: labels[type], sale: 0, rent: 0 }));
  for (const row of rows) {
    const name = row.category === "house" ? "houses" : row.category;
    const target = counts.find((item) => item.type === name) ?? counts[0];
    target[resolveDealType(row.deal_type, Number(row.price ?? 0), row.currency, target.type)] += 1;
  }
  return counts;
}
