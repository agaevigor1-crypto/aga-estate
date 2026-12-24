export type DealType = "sale" | "rent";

const saleWords = /прода[её]тся|продам|продаю|продажа|sotiladi|сотилади/i;
const rentWords = /(?<!\p{L})(?:сда[её]тся\s+(?!в\s+(?:эксплуатац|чернов|\d{4}))|сдаю|сдам|аренда(?!\p{L})|в аренду|посуточно|длительный срок|ijaraga|ижарага)/iu;

/** True only for an offer to rent. "Есть арендатор" in a sale is not one. */
export function offersRent(text: string) {
  return !saleWords.test(text) && rentWords.test(text);
}

/** Homes are not rented for 10 000 USD or more a month here, so such a "rent" is a sale marked by mistake. */
export function resolveDealType(stored: string | null, price: number, currency: string | null, propertyType: string): DealType {
  if (stored !== "rent") return "sale";
  const homeAtSalePrice = propertyType !== "commercial" && (currency ?? "USD").toUpperCase() === "USD" && price >= 10_000;
  return homeAtSalePrice ? "sale" : "rent";
}
