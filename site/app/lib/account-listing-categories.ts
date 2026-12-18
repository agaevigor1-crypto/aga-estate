export const accountListingCategories = ["sale", "rent", "newbuild", "houses", "commercial"] as const;

export type AccountListingCategory = typeof accountListingCategories[number] | "uncategorized";
export type AccountCategoryFilter = AccountListingCategory | "all";

export function accountListingCategory(value: unknown): AccountListingCategory {
  return accountListingCategories.find(category => category === value) ?? "uncategorized";
}

export function countAccountListingCategories(items: readonly { payload: { category?: unknown } }[]) {
  const counts: Record<AccountListingCategory, number> = {
    sale: 0, rent: 0, newbuild: 0, houses: 0, commercial: 0, uncategorized: 0,
  };
  for (const item of items) counts[accountListingCategory(item.payload.category)]++;
  return counts;
}
