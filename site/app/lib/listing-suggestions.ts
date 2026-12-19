import { matchesListingSearch, type SearchableListing } from "./listing-search";

export type ListingSuggestion = SearchableListing & {
  id: string;
  currency?: string | null;
};

export function findListingSuggestions<T extends ListingSuggestion>(query: string, listings: readonly T[], limit = 6): T[] {
  if (query.trim().length < 3) return [];
  return listings.filter(listing => matchesListingSearch(query, listing)).slice(0, limit);
}
