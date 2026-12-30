import "server-only";
import { unstable_cache } from "next/cache";
import { matchesFilters } from "../catalog/filters";
import { catalogPageSize, narrowQuery, scanPage, type CatalogFilters } from "./catalog-query";
import { getDistrictListings, tashkentDistricts, type TashkentDistrict } from "./districts";
import { resolveLocation } from "./location";
import { priceSummary, type PriceSummary } from "./price-trend";
import { readPropertyLocation, type PropertyLocation } from "./property-location";
import { getPublishedProperties, mapProperty, type DbProperty, type PublicProperty } from "./public-properties";
import { supabase } from "./supabase";
import { landings, landingStats, type LandingStats } from "./landing";

/** Карточка каталога: одна обложка, без телефона продавца. */
export type CatalogCard = Omit<PublicProperty, "sellerPhone">;
export type CatalogPage = { items: CatalogCard[]; next: number | null; count: number; exact: boolean };
export type CatalogPin = { id: string; title: string; location: PropertyLocation };

const baseFields = `id,title,category,deal_type,district,residential_complex,rooms,area,floor,total_floors,price,currency,condition,created_at,
  layout:features->layout,location:features->location,smart_location:features->smart_location`;
const textFields = ",address,landmark,description";

type LightRow = Partial<DbProperty> & { id: string; layout?: unknown; location?: unknown; smart_location?: unknown };

function toProperty({ layout, location, smart_location, ...row }: LightRow) {
  return mapProperty({ ...row, features: { layout, location, smart_location } } as unknown as DbProperty);
}

function reader(filters: CatalogFilters | null, ids?: string[]) {
  return async (from: number, to: number): Promise<LightRow[]> => {
    const base = supabase.from("properties").select(baseFields + (filters?.q ? textFields : "")).eq("is_published", true);
    // Типы конструктора запросов Supabase слишком глубокие для обобщённой функции.
    let query = (filters ? narrowQuery(base as never, filters) : base) as typeof base;
    if (ids) query = query.in("id", ids);
    const { data, error } = await query.order("created_at", { ascending: false }).order("id").range(from, to);
    if (error) throw new Error("Catalog unavailable: " + error.message);
    return (data ?? []) as unknown as LightRow[];
  };
}

function toCard(source: PublicProperty): CatalogCard {
  const { sellerPhone, ...property } = source;
  void sellerPhone;
  // Из описания карточке нужна только площадь участка для цены за сотку.
  return { ...property, photos: property.photos.slice(0, 1), description: property.propertyType === "houses" ? property.description : "" };
}

export async function getCardsByIds(ids: string[]): Promise<CatalogCard[]> {
  const found = new Map((await getPublishedProperties(undefined, ids)).map(property => [property.id, toCard(property)]));
  return ids.flatMap(id => found.get(id) ?? []);
}

export async function getCatalogPage(filters: CatalogFilters, offset = 0, onlyIds?: string[]): Promise<CatalogPage> {
  const { ids, ...page } = await scanPage(reader(filters, onlyIds), row => matchesFilters(toProperty(row), filters), { offset });
  return { ...page, items: await getCardsByIds(ids) };
}

export async function getCatalogPins(filters: CatalogFilters, onlyIds?: string[]): Promise<CatalogPin[]> {
  const read = reader(filters, onlyIds);
  const pins: CatalogPin[] = [];
  for (let from = 0; from < 10_000 && pins.length < 2000; from += 500) {
    const rows = await read(from, from + 499);
    for (const row of rows) {
      const location = readPropertyLocation(row.location);
      if (location && matchesFilters(toProperty(row), filters)) pins.push({ id: row.id, title: row.title ?? "", location });
    }
    if (rows.length < 500) break;
  }
  return pins;
}

/** Лёгкий проход по всему каталогу: PostgREST отдаёт не больше 1000 строк за раз. */
async function readAll() {
  const read = reader(null);
  const properties: PublicProperty[] = [];
  for (let from = 0; ; from += 500) {
    const rows = await read(from, from + 499);
    properties.push(...rows.map(toProperty));
    if (rows.length < 500) return properties;
  }
}

export type CatalogOverview = { prices: PriceSummary; legacyDistricts: string[]; districtCounts: Record<string, number> };
const emptyOverview: CatalogOverview = { prices: { districts: {}, complexes: [] }, legacyDistricts: [], districtCounts: {} };

// Сводка по всему каталогу пересчитывается раз в час, а не при каждом открытии страницы.
const cachedOverview = unstable_cache(async (): Promise<CatalogOverview> => {
  const properties = await readAll();
  return {
    prices: priceSummary(properties),
    legacyDistricts: [...new Set(properties.map(p => p.district).filter(name => name && !resolveLocation(name)))],
    districtCounts: Object.fromEntries(tashkentDistricts.map(district => [district.slug, getDistrictListings(properties, district).length])),
  };
}, ["catalog-overview-v1"], { revalidate: 3600 });

export async function getCatalogOverview(): Promise<CatalogOverview> {
  try {
    return await cachedOverview();
  } catch (error) {
    console.error("A.G.A Estate: failed to build catalog overview", error);
    return emptyOverview;
  }
}

const cachedLandingStats = unstable_cache(async (): Promise<Record<string, LandingStats>> => {
  const properties = await readAll();
  return Object.fromEntries(landings.map(landing => [landing.slug, landingStats(properties, landing)]));
}, ["landing-stats-v1"], { revalidate: 3600 });

/** null — цены посчитать не удалось: страница открывается без таблицы. */
export async function getLandingStats(): Promise<Record<string, LandingStats> | null> {
  try {
    return await cachedLandingStats();
  } catch (error) {
    console.error("A.G.A Estate: failed to build landing stats", error);
    return null;
  }
}

export async function getDistrictCards(district: TashkentDistrict) {
  const read = async (from: number, to: number) => {
    const { data, error } = await supabase.from("properties").select(baseFields).eq("is_published", true)
      .or(`district.ilike.${district.name}%,features->smart_location->>district.eq.${district.slug}`)
      .order("created_at", { ascending: false }).order("id").range(from, to);
    if (error) throw new Error("Catalog unavailable: " + error.message);
    return (data ?? []) as unknown as LightRow[];
  };
  const { ids, count, exact } = await scanPage(read, row => getDistrictListings([toProperty(row)], district).length > 0,
    { size: catalogPageSize });
  return { items: await getCardsByIds(ids), count, exact };
}

export async function getPublishedIds(): Promise<string[]> {
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("properties").select("id").eq("is_published", true).order("id").range(from, from + 999);
    if (error) throw new Error("Catalog unavailable: " + error.message);
    ids.push(...(data ?? []).map(({ id }) => id as string));
    if ((data ?? []).length < 1000) return ids;
  }
}
