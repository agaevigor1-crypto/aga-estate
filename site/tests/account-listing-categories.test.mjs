import test from "node:test";
import assert from "node:assert/strict";
import { accountListingCategories, accountListingCategory, countAccountListingCategories } from "../app/lib/account-listing-categories.ts";

test("counts a user's listings by category across statuses without dropping unknown values", () => {
  const counts = countAccountListingCategories([
    { status: "published", payload: { category: "sale" } },
    { status: "draft", payload: { category: "sale" } },
    { status: "pending", payload: { category: "rent" } },
    { status: "archived", payload: { category: "commercial" } },
    { status: "rejected", payload: {} },
    { status: "draft", payload: { category: "old-category" } },
  ]);
  assert.deepEqual(counts, { sale: 2, rent: 1, newbuild: 0, houses: 0, commercial: 1, uncategorized: 2 });
  assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), 6);
});

test("recognizes only supported categories", () => {
  for (const category of accountListingCategories) assert.equal(accountListingCategory(category), category);
  for (const value of [undefined, null, "", "unknown", 1, {}]) assert.equal(accountListingCategory(value), "uncategorized");
});
