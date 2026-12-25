/** Цена за сотку для домов и участков: сотки берём из текста объявления. */
export function pricePerSotka(property: {
  propertyType: string;
  dealType: string;
  price: number;
  currency: string;
  title?: string;
  description?: string;
}): string {
  if (!["houses", "land"].includes(property.propertyType) || property.dealType !== "sale" || property.currency !== "USD") return "";
  const match = `${property.title ?? ""}\n${property.description ?? ""}`.match(/(\d+(?:[.,]\d+)?)\s*-?\s*(?:сот(?:ок|ых|ка|ки)?|sotix)(?![а-яёa-z])/i);
  const sotka = match ? Number(match[1].replace(",", ".")) : 0;
  const value = sotka > 0 ? Math.round(property.price / sotka) : 0;
  return value >= 500 && value <= 2_000_000 ? `${value.toLocaleString("ru-RU")} у.е.` : "";
}
