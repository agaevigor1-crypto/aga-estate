export type PropertyLocation = { lat: number; lng: number };
export type MapBounds = { south: number; north: number; west: number; east: number };

export function readPropertyLocation(value: unknown): PropertyLocation | null {
  if (!value || typeof value !== "object") return null;
  const { lat, lng } = value as Partial<PropertyLocation>;
  if (typeof lat !== "number" || typeof lng !== "number" ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function isWithinBounds(location: PropertyLocation, bounds: MapBounds) {
  const longitude = bounds.west + ((location.lng - bounds.west) % 360 + 360) % 360;
  return location.lat >= bounds.south && location.lat <= bounds.north && longitude <= bounds.east;
}
