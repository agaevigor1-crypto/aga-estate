import { matchesLocation } from "../lib/location";
import type { PublicProperty } from "../lib/public-properties";
import { matchesListingSearch } from "../lib/listing-search";
import { findMetro, metroIds } from "../lib/metro";

export const numberFilters = [
  ["minPrice", "Цена от (USD)"], ["maxPrice", "Цена до (USD)"],
  ["minArea", "Площадь от (м²)"], ["maxArea", "Площадь до (м²)"],
  ["minFloor", "Этаж от"], ["maxFloor", "Этаж до"],
  ["minFloors", "Этажность дома от"], ["maxFloors", "Этажность дома до"],
] as const;

const roomsOptions = ["1", "2", "3", "4", "5"];
const renovations = ["yes", "no"];
export const dealOptions = ["sale", "rent"] as const;
export const typeOptions = ["apartment", "newbuild", "houses", "commercial"] as const;
export type DealOption = (typeof dealOptions)[number];
export type TypeOption = (typeof typeOptions)[number];
export const filterKeys = ["category", "region", "city", "q", "district", "metro", "rooms", "renovation", ...numberFilters.map(([key]) => key)];
type Range = { min?: number; max?: number };

function number(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

/** category=sale,apartment,houses: одна сделка и любое число типов. Старые ссылки с одним значением работают как раньше. */
export function readCategories(value: string | null): { deal: DealOption | ""; types: TypeOption[] } {
  const chosen = (value ?? "").split(",");
  const deals = dealOptions.filter(item => chosen.includes(item));
  const types = typeOptions.filter(item => chosen.includes(item));
  // Обе сделки или все типы сразу означают «без ограничения».
  return { deal: deals.length === 1 ? deals[0] : "", types: types.length === typeOptions.length ? [] : types };
}

/** Нажатие кнопки: тип добавляется или убирается, сделка заменяет другую. Возвращает новое значение category. */
export function toggleCategory(value: string | null, item: DealOption | TypeOption): string {
  const { deal, types } = readCategories(value);
  const isDeal = item === "sale" || item === "rent";
  const nextDeal = isDeal ? (deal === item ? "" : item) : deal;
  const nextTypes = typeOptions.filter(type => (type === item) !== types.includes(type));
  return categoryValue(nextDeal, isDeal ? types : nextTypes);
}

function categoryValue(deal: DealOption | "", types: readonly TypeOption[]) {
  return [deal, ...(types.length === typeOptions.length ? [] : types)].filter(Boolean).join(",");
}

export function readFilters(params: URLSearchParams | { get(key: string): string | null }) {
  const rooms = params.get("rooms") ?? "";
  const renovation = params.get("renovation") ?? "";
  const metro = params.get("metro") ?? "";
  return {
    q: (params.get("q") ?? "").slice(0, 160),
    ...readCategories(params.get("category")),
    region: params.get("region") ?? "",
    city: params.get("city") ?? "",
    district: params.get("district") ?? "",
    metro: metro === "any" || metroIds.includes(metro) ? metro : "",
    rooms: roomsOptions.includes(rooms) ? rooms : "",
    renovation: renovations.includes(renovation) ? renovation : "",
    price: { min: number(params.get("minPrice")), max: number(params.get("maxPrice")) },
    area: { min: number(params.get("minArea")), max: number(params.get("maxArea")) },
    floor: { min: number(params.get("minFloor")), max: number(params.get("maxFloor")) },
    totalFloors: { min: number(params.get("minFloors")), max: number(params.get("maxFloors")) },
  };
}

function inRange(value: number, { min, max }: Range) {
  if (min === undefined && max === undefined) return true;
  return value > 0 && (min === undefined || value >= min) && (max === undefined || value <= max);
}

function renovationStatus(value: string) {
  const normalized = value.trim().toLowerCase().replaceAll("ё", "е");
  if (!normalized || /не указан|не известно|неизвестно/.test(normalized)) return "";
  if (/без ремонт|без отделк|требу\S* ремонт|чернов|под чистов|предчистов|коробк/.test(normalized)) return "no";
  if (/ремонт|хорошее состояние|косметическ|чистов\S* отделк/.test(normalized)) return "yes";
  return "";
}

function nearMetro(property: Omit<PublicProperty, "sellerPhone">, metro: string) {
  const found = findMetro(property.title, property.address, property.landmark, property.description);
  return metro === "any" ? found.length > 0 : found.includes(metro);
}

export function matchesFilters(property: Omit<PublicProperty, "sellerPhone">, filters: ReturnType<typeof readFilters>) {
  const { deal, types, metro, rooms, renovation, price, area, floor, totalFloors } = filters;
  const categoryMatches = (!deal || property.dealType === deal) && (!types.length || types.includes(property.propertyType));
  const usdPrice = property.currency.toUpperCase() === "USD" ? property.price : 0;
  return categoryMatches &&
    (matchesListingSearch(filters.q, property) || matchesLocation(property.district, filters)) &&
    matchesLocation(property.district, {...filters,q:""}) &&
    (!metro || nearMetro(property, metro)) &&
    (!rooms || (rooms === "5" ? property.rooms >= 5 : property.rooms === Number(rooms))) &&
    (!renovation || renovationStatus(property.renovation) === renovation) &&
    inRange(usdPrice, price) && inRange(property.area, area) &&
    inRange(property.floor, floor) && inRange(property.totalFloors, totalFloors);
}

/** Одинаковый запрос для сервера и браузера: только известные фильтры и в одном порядке. */
export function catalogQuery(params: { get(key: string): string | null }) {
  const result = new URLSearchParams();
  for (const key of filterKeys) {
    const value = params.get(key);
    if (value) result.set(key, value);
  }
  if (params.get("newYear") === "1") result.set("newYear", "1");
  return result.toString();
}
