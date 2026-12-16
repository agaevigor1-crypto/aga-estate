
import { supabase, publicPropertySupabase } from "./supabase";
import { isUrgencyLevel, type UrgencyLevel } from "./urgency";
import { formatListingDate, getListingAgeBand, type ListingAgeBand } from "./listing-age";

export type PublicCategory = "sale" | "rent" | "newbuild" | "houses" | "commercial";
export type PublicPropertyType = "apartment" | "newbuild" | "houses" | "commercial";

export type PublicProperty = {
  id: string;
  title: string;
  category: PublicCategory;
  propertyType: PublicPropertyType;
  dealType: "sale" | "rent";
  district: string;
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
  mortgageAvailable: boolean;
  mortgageAmount: number | null;
  urgency: UrgencyLevel | null;
  createdDateLabel: string;
  ageLabel: string;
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
  published_at: string | null;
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

function mapPropertyType(row: DbProperty): PublicPropertyType {
  if (row.category === "commercial") return "commercial";
  if (row.category === "newbuild") return "newbuild";
  if (row.category === "house" || row.category === "houses") return "houses";
  return "apartment";
}

function mapCategory(row: DbProperty): PublicCategory {
  const type = mapPropertyType(row);
  if (type !== "apartment") return type;
  return row.deal_type === "rent" ? "rent" : "sale";
}

function mapProperty(row: DbProperty): PublicProperty {
  const images = [...(row.property_images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );

  const photos = images
    .map((image) => {
      const { data } = supabase.storage
        .from("property-photos")
        .getPublicUrl(image.storage_path);
      return data.publicUrl;
    })
    .filter(Boolean);

  const features = row.features ?? {};
  const createdAt = row.published_at ?? row.created_at ?? "";
  const ageDays = createdAt ? Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 86_400_000)) : null;
  const ageLabel = ageDays === null || !Number.isFinite(ageDays) ? "" : ageDays === 0 ? "Сегодня" : ageDays === 1 ? "Вчера" : ageDays < 30 ? `${ageDays} дн. на сайте` : ageDays < 365 ? `${Math.floor(ageDays / 30)} мес. на сайте` : `${Math.floor(ageDays / 365)} г. на сайте`;
  const urgency = isUrgencyLevel(features.urgency)
    ? features.urgency
    : /срочн/i.test(row.title + " " + (row.description ?? ""))
      ? "urgent"
      : null;

  return {
    id: row.id,
    title: row.title,
    category: mapCategory(row),
    propertyType: mapPropertyType(row),
    dealType: row.deal_type === "rent" ? "rent" : "sale",
    district: row.district ?? "",
    address: row.address ?? "",
    landmark: row.landmark ?? "",
    complex: row.residential_complex ?? "",
    rooms: Number(row.rooms ?? 0),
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
    mortgageAvailable: features.mortgage_available === true,
    mortgageAmount: Number.isFinite(Number(features.mortgage_amount)) && Number(features.mortgage_amount) > 0 ? Number(features.mortgage_amount) : null,
    urgency,
    createdDateLabel: formatListingDate(createdAt),
    ageLabel,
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
  published_at,
  features,
  property_images (storage_path, sort_order)
`;

export async function getPublishedProperties(limit?: number, ids?: string[]): Promise<PublicProperty[]> {
  if (ids?.length === 0) return [];
  let query = publicPropertySupabase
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
  const { data, error } = await publicPropertySupabase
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
