export type ListingAgeBand = "week" | "month" | "old";

export const listingAgeStyles: Record<ListingAgeBand, string> = {
  week: "bg-green-100 text-green-800",
  month: "bg-yellow-100 text-yellow-900",
  old: "bg-red-100 text-red-800",
};

export function getListingAgeBand(createdAt: string): ListingAgeBand {
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp)) return "old";
  const ageDays = Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
  if (ageDays <= 7) return "week";
  if (ageDays <= 45) return "month";
  return "old";
}

export function formatListingDate(createdAt: string): string {
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}
