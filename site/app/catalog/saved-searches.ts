import { filterKeys } from "./filters";

export function searchQuery(params: { get(key: string): string | null }) {
  const clean = new URLSearchParams();
  for (const key of [...filterKeys, "newYear"]) {
    const value = params.get(key);
    if (value && value.length <= 150 && value !== "all") clean.set(key, value);
  }
  return clean.toString();
}

export function readSavedSearches(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.length <= 1000)
    .map(item => searchQuery(new URLSearchParams(item))).filter(Boolean))].slice(0, 20);
}
