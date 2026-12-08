const LISTING_TERM_MONTHS = 2;

export function listingExpiryDate(publishedAt: string | null | undefined, createdAt: string | null | undefined): Date | null {
  const source = publishedAt || createdAt;
  if (!source) return null;
  const start = new Date(source);
  if (Number.isNaN(start.getTime())) return null;
  const day = start.getDate();
  const expires = new Date(start);
  expires.setDate(1);
  expires.setMonth(expires.getMonth() + LISTING_TERM_MONTHS);
  const lastDayOfTargetMonth = new Date(expires.getFullYear(), expires.getMonth() + 1, 0).getDate();
  expires.setDate(Math.min(day, lastDayOfTargetMonth));
  return expires;
}

export function isListingExpired(
  publishedAt: string | null | undefined,
  createdAt: string | null | undefined,
  now = new Date(),
): boolean {
  const expires = listingExpiryDate(publishedAt, createdAt);
  return expires !== null && now.getTime() >= expires.getTime();
}
