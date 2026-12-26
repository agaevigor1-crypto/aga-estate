import { matchesLocation } from "../lib/location";
import type { PublicProperty } from "../lib/public-properties";
import { matchesListingSearch } from "../lib/listing-search";

export const numberFilters = [
  ["minPrice", "Цена от (USD)"], ["maxPrice", "Цена до (USD)"],
  ["minArea", "Площадь от (м²)"], ["maxArea", "Площадь до (м²)"],
  ["minFloor", "Этаж от"], ["maxFloor", "Этаж до"],
  ["minFloors", "Этажность дома от"], ["maxFloors", "Этажность дома до"],
] as const;

const roomsOptions = ["1", "2", "3", "4", "5"];
const renovations = ["yes", "no"];
const categoryOptions = ["sale", "rent", "newbuild", "houses", "commercial"];
export const filterKeys = ["category", "region", "city", "q", "district", "rooms", "renovation", ...numberFilters.map(([key]) => key)];
type Range = { min?: number; max?: number };

function number(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function readFilters(params: URLSearchParams | { get(key: string): string | null }) {
  const category = params.get("category") ?? "";
  const rooms = params.get("rooms") ?? "";
  const renovation = params.get("renovation") ?? "";
  return {
    q: (params.get("q") ?? "").slice(0, 160),
    category: categoryOptions.includes(category) ? category : "all",
    region: params.get("region") ?? "",
    city: params.get("city") ?? "",
    district: params.get("district") ?? "",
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

export function matchesFilters(property: PublicProperty, filters: ReturnType<typeof readFilters>) {
  const { category, rooms, renovation, price, area, floor, totalFloors } = filters;
  const categoryMatches = category === "all" ||
    (category === "sale" || category === "rent" ? property.dealType === category : property.propertyType === category);
  const usdPrice = property.currency.toUpperCase() === "USD" ? property.price : 0;
  return categoryMatches &&
    (matchesListingSearch(filters.q, property) || matchesLocation(property.district, filters)) &&
    matchesLocation(property.district, {...filters,q:""}) &&
    (!rooms || (rooms === "5" ? property.rooms >= 5 : property.rooms === Number(rooms))) &&
    (!renovation || renovationStatus(property.renovation) === renovation) &&
    inRange(usdPrice, price) && inRange(property.area, area) &&
    inRange(property.floor, floor) && inRange(property.totalFloors, totalFloors);
}

export function savedSearch(params: { get(key: string): string | null }) {
  const filters = readFilters(params);
  const criteria: Record<string, string | number> = {};
  if (filters.category !== "all") criteria.category = filters.category;
  if (filters.district) criteria.district = filters.district;
  if (filters.rooms) criteria.rooms = filters.rooms;
  if (filters.renovation) criteria.renovation = filters.renovation;
  const ranges = [
    ["Price", filters.price], ["Area", filters.area], ["Floor", filters.floor], ["Floors", filters.totalFloors],
  ] as const;
  for (const [key, { min, max }] of ranges) {
    if (min !== undefined) criteria[`min${key}`] = min;
    if (max !== undefined) criteria[`max${key}`] = max;
  }
  const query = new URLSearchParams(Object.entries(criteria).map(([key, value]) => [key, String(value)]));
  return { criteria, query: query.toString() };
}
