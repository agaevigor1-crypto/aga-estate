import { reviewed } from "./cadastre";
import { storedLabel } from "./location";
import { resolveDealType } from "./deal-type";
import { cleanTitle, isNewBuilding, listingComplex, resultingRooms } from "./listing-rules";
import { findDistrict } from "./quick-fill";

import { supabase } from "./supabase";
import { catalogPhotoUrl } from "./catalog-photo";
import { isUrgencyLevel, type UrgencyLevel } from "./urgency";
import { formatListingDate, getListingAgeBand, type ListingAgeBand } from "./listing-age";
import { readPropertyLocation, type PropertyLocation } from "./property-location";

export type PublicCategory = "sale" | "rent" | "newbuild" | "houses" | "commercial";
export type PublicPropertyType = "apartment" | "newbuild" | "houses" | "commercial";

export type PublicProperty = {
  id: string;
  title: string;
  category: PublicCategory;
  propertyType: PublicPropertyType;
  dealType: "sale" | "rent";
  district: string;
  location: PropertyLocation | null;
  cadastralVerified: boolean;
  address: string;
  landmark: string;
  complex: string;
  rooms: number;
  layout: string;
  area: number;
  floor: number;
  totalFloors: number;
  price: number;
  currency: string;
  renovation: string;
  furnished: string;
  description: string;
  sellerPhone: string;
  urgency: UrgencyLevel | null;
  createdDateLabel: string;
  ageBand: ListingAgeBand | null;
  photos: string[];
};

type DbPropertyImage = {
  storage_path: string;
  sort_order: number | null;
};

type DbProperty = {
  id: string;
  title: string;
  category: string;
  deal_type: string;
  district: string | null;
  address: string | null;
  landmark: string | null;
  residential_complex: string | null;
  rooms: number | null;
  area: number | string | null;
  floor: number | null;
  total_floors: number | null;
  price: number | string | null;
  currency: string | null;
  condition: string | null;
  description: string | null;
  seller_phone: string | null;
  created_at: string | null;
  features: Record<string, unknown> | null;
  property_images?: DbPropertyImage[] | null;
};

export const categoryLabels: Record<PublicCategory, string> = {
  sale: "Продажа квартир",
  rent: "Аренда квартир",
  newbuild: "Новостройки",
  houses: "Дома",
  commercial: "Коммерческие помещения",
};

function mapComplex(row: DbProperty) {
  return listingComplex(row.residential_complex, row.title + "\n" + (row.description ?? ""));
}

function mapPropertyType(row: DbProperty): PublicPropertyType {
  if (row.category === "commercial") return "commercial";
  if (row.category === "newbuild") return "newbuild";
  if (row.category === "house" || row.category === "houses") return "houses";
  const dealType = resolveDealType(row.deal_type, Number(row.price ?? 0), row.currency, "apartment");
  return isNewBuilding(mapComplex(row), dealType) ? "newbuild" : "apartment";
}

/** Listings saved without a district are found by the district filter when their own text names exactly one. */
function mapDistrict(row: DbProperty) {
  return row.district || findDistrict([row.title, row.address, row.landmark, row.description].filter(Boolean).join("\n")) || "";
}

function mapDealType(row: DbProperty) {
  return resolveDealType(row.deal_type, Number(row.price ?? 0), row.currency, mapPropertyType(row));
}

function mapCategory(row: DbProperty): PublicCategory {
  const type = mapPropertyType(row);
  return type === "apartment" ? mapDealType(row) : type;
}

function mapProperty(row: DbProperty): PublicProperty {
  const images = [...(row.property_images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );

  const photos = images
    .map((image) => catalogPhotoUrl(image.storage_path))
    .filter(Boolean);

  const features = row.features ?? {};
  const createdAt = row.created_at ?? "";
  const urgency = isUrgencyLevel(features.urgency)
    ? features.urgency
    : /срочн/i.test(row.title + " " + (row.description ?? ""))
      ? "urgent"
      : null;

  return {
    id: row.id,
    title: cleanTitle(row.title, row.residential_complex),
    category: mapCategory(row),
    propertyType: mapPropertyType(row),
    dealType: mapDealType(row),
    district: storedLabel(mapDistrict(row),features.smart_location),
    location: readPropertyLocation(features.location),
    cadastralVerified: reviewed(row),
    address: row.address ?? "",
    landmark: row.landmark ?? "",
    complex: mapComplex(row),
    rooms: resultingRooms(Number(row.rooms ?? 0), row.title + "\n" + (row.description ?? "")),
    layout: typeof features.layout === "string" ? features.layout : "",
    area: Number(row.area ?? 0),
    floor: Number(row.floor ?? 0),
    totalFloors: Number(row.total_floors ?? 0),
    price: Number(row.price ?? 0),
    currency: row.currency ?? "USD",
    renovation: row.condition ?? "",
    furnished: typeof features.furnished === "string" ? features.furnished : "",
    description: row.description ?? "",
    sellerPhone: row.seller_phone ?? "",
    urgency,
    createdDateLabel: formatListingDate(createdAt),
    ageBand: createdAt ? getListingAgeBand(createdAt) : null,
    photos,
  };
}

const propertySelect = `
  id,
  title,
  category,
  deal_type,
  district,
  address,
  landmark,
  residential_complex,
  rooms,
  area,
  floor,
  total_floors,
  price,
  currency,
  condition,
  description,
  seller_phone,
  created_at,
  features,
  property_images (storage_path, sort_order)
`;

// Hydrate the complete catalog before applying interactive filters. PostgREST
// caps individual responses even when the caller doesn't specify a limit.
export async function getCatalogProperties(): Promise<PublicProperty[]> {
  const pageSize = 500;
  const properties = new Map<string, PublicProperty>();
  for (let offset = 0; ; ) {
    const { data, error, count } = await supabase.from("properties")
      .select(propertySelect, { count: "exact" })
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) {
      console.error("A.G.A Estate: failed to load catalog", error.message);
      return [];
    }
    const rows = (data ?? []) as unknown as DbProperty[];
    for (const row of rows) properties.set(row.id, mapProperty(row));
    offset += rows.length;
    if (!rows.length || (count === null ? rows.length < pageSize : offset >= count)) break;
  }
  return Array.from(properties.values());
}

export async function getPublishedProperties(limit?: number, ids?: string[]): Promise<PublicProperty[]> {
  if (ids?.length === 0) return [];
  let query = supabase
    .from("properties")
    .select(propertySelect)
    .eq("is_published", true)
    .order("created_at", { ascending: false });
  if (ids) query = query.in("id", ids);
  const { data, error } = await (limit === undefined ? query : query.limit(limit));

  if (error) {
    console.error("A.G.A Estate: failed to load published properties", error.message);
    return [];
  }

  return ((data ?? []) as unknown as DbProperty[]).map(mapProperty);
}

export async function getPublishedPropertyById(
  id: string,
): Promise<PublicProperty | null> {
  const { data, error } = await supabase
    .from("properties")
    .select(propertySelect)
    .eq("id", id)
    .eq("is_published", true)
    .maybeSingle();

  if (error) {
    console.error("A.G.A Estate: failed to load property", error.message);
    return null;
  }

  return data ? mapProperty(data as unknown as DbProperty) : null;
}
