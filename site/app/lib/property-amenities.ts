export const propertyAmenities = [
  { id: "balcony", label: "Балкон / лоджия", terms: /балкон|лоджи/i },
  { id: "elevator", label: "Лифт", terms: /лифт/i },
  { id: "air_conditioning", label: "Кондиционер", terms: /кондиционер|сплит-систем/i },
  { id: "furniture", label: "Мебель", terms: /мебел|укомплектован/i },
  { id: "appliances", label: "Бытовая техника", terms: /бытов.*техник|стиральн|холодильник/i },
  { id: "parking", label: "Парковка", terms: /парковк|паркинг/i },
  { id: "security", label: "Охрана / домофон", terms: /охран|домофон|видеонаблюден/i },
  { id: "playground", label: "Детская площадка", terms: /детск.*площадк/i },
] as const;

export type PropertyAmenityId = (typeof propertyAmenities)[number]["id"];

export function normalizeAmenities(value: unknown): PropertyAmenityId[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(propertyAmenities.map((item) => item.id));
  return value.filter((item): item is PropertyAmenityId => typeof item === "string" && ids.has(item as PropertyAmenityId));
}
