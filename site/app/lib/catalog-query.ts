// Чистая логика постраничного каталога: без базы, чтобы её можно было проверить тестами.
import { readFilters } from "../catalog/filters";
import { districts, resolveLocation, towns } from "./location";

export const catalogPageSize = 24;
export type CatalogFilters = ReturnType<typeof readFilters>;

// Самая длинная часть названия без апострофов: их в объявлениях пишут по-разному.
function stem(name: string) {
  return name.split(/[^\p{L}\p{N}-]+/u).sort((a, b) => b.length - a.length)[0];
}

export function placeCondition(filters: Pick<CatalogFilters, "city" | "district">): string | null {
  const id = filters.city || resolveLocation(filters.district)?.district || filters.district;
  const key = filters.city ? "city" : "district";
  const place = (filters.city ? towns : districts).find(item => item.id === id);
  if (!place) return null;
  const stems = [...new Set([place.RU, place.UZ, place.EN].map(stem))];
  return [`features->smart_location->>${key}.eq.${place.id}`, ...stems.map(name => `district.ilike.%${name}%`)].join(",");
}

type Narrowable<T> = {
  eq(column: string, value: string | number): T;
  gte(column: string, value: number): T;
  lte(column: string, value: number): T;
  in(column: string, values: string[]): T;
  or(condition: string): T;
};

/**
 * Предварительный отбор в базе. Он может вернуть лишнее, но не должен терять подходящее:
 * окончательно решает matchesFilters.
 */
export function narrowQuery<T extends Narrowable<T>>(query: T, filters: CatalogFilters): T {
  let next = query;
  const { types } = filters;
  if (types.includes("apartment")) {
    // Квартирой считается всё, что не отнесено к другим типам, поэтому исключаем невыбранные.
    const excluded = [...(types.includes("newbuild") ? [] : ["newbuild"]), ...(types.includes("houses") ? [] : ["house", "houses"]),
      ...(types.includes("commercial") ? [] : ["commercial"])];
    for (const name of excluded) next = next.or(`category.is.null,category.neq.${name}`);
  } else if (types.length) next = next.in("category", types.flatMap(type => type === "houses" ? ["house", "houses"] : [type]));
  if (filters.deal === "rent") next = next.eq("deal_type", "rent");
  if (filters.deal === "sale") next = next.or("deal_type.is.null,deal_type.neq.rent,price.gte.10000");
  if (filters.rooms) next = filters.rooms === "5" ? next.gte("rooms", 5) : next.eq("rooms", Number(filters.rooms));
  for (const [column, range] of [["price", filters.price], ["area", filters.area], ["floor", filters.floor], ["total_floors", filters.totalFloors]] as const) {
    if (range.min !== undefined) next = next.gte(column, range.min);
    if (range.max !== undefined) next = next.lte(column, range.max);
  }
  const place = placeCondition(filters);
  if (place) next = next.or(place);
  return next;
}

export type ScanResult = { ids: string[]; next: number | null; count: number; exact: boolean };

/**
 * Читает строки пачками, пока не наберёт страницу. count — сколько подошло среди прочитанных;
 * exact = true, если прочитано всё.
 */
export async function scanPage<Row extends { id: string }>(
  read: (from: number, to: number) => Promise<Row[]>,
  matches: (row: Row) => boolean,
  { offset = 0, size = catalogPageSize, batch = 500, maxBatches = 6 } = {},
): Promise<ScanResult> {
  const ids: string[] = [];
  let count = 0;
  let next: number | null = null;
  let position = offset;
  for (let round = 0; round < maxBatches; round++) {
    const rows = await read(position, position + batch - 1);
    for (const [index, row] of rows.entries()) {
      if (!matches(row)) continue;
      count++;
      if (ids.length < size) ids.push(row.id);
      else next ??= position + index;
    }
    position += rows.length;
    if (rows.length < batch) return { ids, next, count, exact: offset === 0 };
    if (ids.length === size) return { ids, next: next ?? position, count, exact: false };
  }
  return { ids, next: next ?? position, count, exact: false };
}
