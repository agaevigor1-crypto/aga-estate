import { readPropertyLocation } from "./property-location";

export function sameNumber(value: unknown, official: unknown) {
  if (
    typeof value !== "string" ||
    typeof official !== "string" ||
    value.length > 48 ||
    official.length > 48
  )
    return false;
  const n = value.replace(/\s/g, "");
  return /^\d+([:-]\d+)+$/.test(n) && n === official.replace(/\s/g, "");
}
type Item = {
  id: string;
  district: string | null;
  address: string | null;
  category: string;
  area: string | number | null;
  floor: number | null;
  rooms: number | null;
  total_floors: number | null;
  features: Record<string, unknown> | null;
};
export function identity(item: Item) {
  const point = readPropertyLocation(item.features?.location);
  return JSON.stringify([
    item.id,
    item.district,
    item.address,
    item.category,
    Number(item.area),
    item.floor,
    item.rooms,
    item.total_floors,
    point?.lat,
    point?.lng,
  ]);
}
export function reviewed(item: Item) {
  const review = item.features?.cadastre_review as
    Record<string, unknown> | undefined;
  return (
    !!item.address?.trim() &&
    !!review &&
    (review.source === "registry" || review.source === "extract") &&
    review.identity === identity(item)
  );
}
export function cleanFeatures(features: Record<string, unknown>) {
  const copy = { ...features };
  delete copy.cadastral_number;
  delete copy.cadastral_verification;
  delete copy.cadastre_review;
  return copy;
}
