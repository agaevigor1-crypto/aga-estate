import type { MetadataRoute } from "next";
import { getPublishedProperties } from "./lib/public-properties";
import { getDistrictListings, tashkentDistricts } from "./lib/districts";

const siteUrl = "https://www.agaestate.uz";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const basePages: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: siteUrl + "/catalog", changeFrequency: "daily", priority: 0.9 },
    { url: siteUrl + "/mortgage", changeFrequency: "monthly", priority: 0.8 },
    { url: siteUrl + "/offers", changeFrequency: "weekly", priority: 0.8 },
    { url: siteUrl + "/rayony", changeFrequency: "weekly", priority: 0.8 },
    { url: siteUrl + "/charvak", changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl + "/kyzylkum", changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl + "/rabota", changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl + "/app", changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl + "/news", changeFrequency: "weekly", priority: 0.7 },
    { url: siteUrl + "/guides", changeFrequency: "monthly", priority: 0.7 },
    { url: siteUrl + "/guides/ekzamen-rieltora", changeFrequency: "monthly", priority: 0.5 },
    { url: siteUrl + "/guides/checklist-osmotra-kvartiry", changeFrequency: "monthly", priority: 0.6 },
  ];

  const properties = await getPublishedProperties();
  const propertyPages: MetadataRoute.Sitemap = properties.map((property) => ({
    url: siteUrl + "/property/" + property.id,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  const districtPages: MetadataRoute.Sitemap = tashkentDistricts
    .filter((district) => getDistrictListings(properties, district).length > 0)
    .map((district) => ({
      url: siteUrl + "/rayony/" + district.slug,
      changeFrequency: "daily",
      priority: 0.7,
    }));

  return [...basePages, ...districtPages, ...propertyPages];
}
