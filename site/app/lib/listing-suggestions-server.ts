import "server-only";
import { supabase } from "./supabase";
import { findListingSuggestions, type ListingSuggestion } from "./listing-suggestions";

type SearchRow = {
  id: string; title: string; category: string | null; deal_type: string | null;
  district: string | null; address: string | null; landmark: string | null;
  residential_complex: string | null; rooms: number | null; area: number | string | null;
  floor: number | null; total_floors: number | null; price: number | string | null;
  currency: string | null; condition: string | null; description: string | null;
  features: Record<string, unknown> | null;
};

export async function getListingSuggestions(query: string): Promise<ListingSuggestion[]> {
  const results: ListingSuggestion[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("properties")
      .select("id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,features")
      .eq("is_published", true).order("created_at", { ascending: false }).order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Listing search unavailable");
    const rows = (data ?? []) as unknown as SearchRow[];
    const listings: ListingSuggestion[] = rows.map(row => ({
      id: row.id, title: row.title, district: row.district, address: row.address,
      landmark: row.landmark, complex: row.residential_complex, rooms: row.rooms, area: row.area,
      floor: row.floor, totalFloors: row.total_floors, price: row.price, currency: row.currency,
      renovation: row.condition, description: row.description,
      category: row.category && row.category !== "apartment" ? row.category : row.deal_type ?? "sale",
      propertyType: row.category, dealType: row.deal_type,
      layout: typeof row.features?.layout === "string" ? row.features.layout : "",
    }));
    // Return only public display fields to the browser.
    results.push(...findListingSuggestions(query, listings, 6 - results.length).map(({ id, title, district, area, price, currency }) =>
      ({ id, title, district, area, price, currency })));
    if (results.length >= 6 || rows.length < pageSize) return results;
  }
}
