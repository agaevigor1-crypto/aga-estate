import "server-only";
import { resolveDealType } from "./deal-type";
import { cleanComplex, cleanTitle } from "./listing-rules";
import { supabase } from "./supabase";
import { findListingSuggestions, type ListingSuggestion } from "./listing-suggestions";
import { listingCandidateTerms } from "./listing-search";

type SearchRow = {
  id: string; title: string; category: string | null; deal_type: string | null;
  district: string | null; address: string | null; landmark: string | null;
  residential_complex: string | null; rooms: number | null; area: number | string | null;
  floor: number | null; total_floors: number | null; price: number | string | null;
  currency: string | null; condition: string | null; description: string | null;
  features: Record<string, unknown> | null;
};

const selectFields = "id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,features";
const textFields = ["title", "description", "district", "address", "landmark", "residential_complex", "condition", "category", "deal_type"];
const numberFields = ["rooms", "area", "floor", "total_floors", "price"];
const candidateLimit = 300;

function toSuggestion(row: SearchRow): ListingSuggestion {
  const propertyType = row.category === "commercial" || row.category === "newbuild" ? row.category
    : row.category === "house" || row.category === "houses" ? "houses" : "apartment";
  const dealType = resolveDealType(row.deal_type, Number(row.price ?? 0), row.currency, propertyType);
  return {
    id: row.id, title: cleanTitle(row.title, row.residential_complex), district: row.district, address: row.address,
    landmark: row.landmark, complex: cleanComplex(row.residential_complex), rooms: row.rooms, area: row.area,
    floor: row.floor, totalFloors: row.total_floors, price: row.price, currency: row.currency,
    renovation: row.condition, description: row.description,
    category: propertyType === "apartment" ? dealType : propertyType, propertyType, dealType,
    layout: typeof row.features?.layout === "string" ? row.features.layout : "",
  };
}

export async function getListingSuggestions(query: string): Promise<ListingSuggestion[]> {
  const terms = listingCandidateTerms(query);
  if (!terms.length) return [];
  // Terms contain only letters and digits, so user input cannot alter the filter.
  const filters = terms.slice(0, 12).flatMap(term => [
    ...textFields.map(field => `${field}.ilike.%${term}%`),
    ...(/^\d{1,9}$/.test(term) ? numberFields.map(field => `${field}.eq.${term}`) : []),
  ]);
  const signal = AbortSignal.timeout(5000);
  const { data, error } = await supabase.from("properties").select(selectFields)
    .eq("is_published", true).or(filters.join(","))
    .order("created_at", { ascending: false }).order("id").limit(candidateLimit).abortSignal(signal);
  if (error) throw new Error("Listing search unavailable");
  const rows = (data ?? []) as unknown as SearchRow[];
  const matches = findListingSuggestions(query, rows.map(toSuggestion));

  // A small recent sample preserves typo matching for names without aliases.
  // Never page through the entire catalogue for a public autocomplete request.
  if (matches.length < 6) {
    const recent = await supabase.from("properties").select(selectFields)
      .eq("is_published", true).order("created_at", { ascending: false }).order("id")
      .limit(candidateLimit).abortSignal(signal);
    if (!recent.error) {
      const seen = new Set(matches.map(item => item.id));
      const extra = findListingSuggestions(query, ((recent.data ?? []) as unknown as SearchRow[]).map(toSuggestion), 300)
        .filter(item => !seen.has(item.id));
      matches.push(...extra.slice(0, 6 - matches.length));
    }
  }
  return matches.map(({ id, title, district, area, price, currency }) => ({ id, title, district, area, price, currency }));
}
