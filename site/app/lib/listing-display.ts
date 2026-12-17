import type { SiteLanguage } from "../components/SiteLanguage";
import { districtText, siteText } from "./site-language";

export function listingCardFacts(listing: {
  district?: string | null; rooms?: number; area?: number; floor?: number; totalFloors?: number;
}, language: SiteLanguage) {
  const district = listing.district?.trim() ?? "";
  const districtLabel = district && language === "RU" && !/район/i.test(district)
    ? `${district} район` : districtText(language, district);
  return [
    districtLabel,
    listing.rooms && listing.rooms > 0 ? `${listing.rooms} ${siteText(language, "комн.", "xona", "rooms")}` : "",
    listing.area && listing.area > 0 ? `${listing.area} м²` : "",
    listing.floor && listing.floor > 0
      ? `${listing.floor}/${listing.totalFloors || "—"} ${siteText(language, "этаж", "qavat", "floor")}` : "",
  ].filter(Boolean).join(" · ");
}

type ListingLocation = {
  title: string;
  district?: string | null;
  complex?: string | null;
  residential_complex?: string | null;
  landmark?: string | null;
};

export function cleanListingAddress(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/\s*[([]?\s*(?:ориентир|ор-р|рядом с|возле)\b.*$/i, "")
    .replace(/[()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,;.-]+$/, "")
    .trim();
}

export function cleanListingLandmark(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/^\s*(?:ориентир|ор-р|ориентиры)\s*[:—–-]?\s*/i, "")
    .replace(/\s*[([]?\s*$/, "")
    .replace(/^[\s()[\]]+|[\s()[\]]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function listingDisplayTitle(listing: ListingLocation) {
  const title = listing.title.trim();
  const complex = String(listing.complex ?? listing.residential_complex ?? "").replace(/^\s*ЖК\s*/i, "").trim();
  const landmark = cleanListingLandmark(listing.landmark);
  const district = String(listing.district ?? "").trim();
  const location = complex || landmark || district;
  if (!location || title.toLocaleLowerCase("ru").includes(location.toLocaleLowerCase("ru"))) return title;
  return `${title} · ${complex ? "ЖК " : ""}${location}`;
}
