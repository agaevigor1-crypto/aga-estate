import type { MetadataRoute } from "next";
import { getPublishedProperties } from "./lib/public-properties";

const siteUrl = "https://www.agaestate.uz";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const basePages: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/catalog`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    { url: `${siteUrl}/news`, changeFrequency: "weekly", priority: 0.7 },
  ];

  const properties = await getPublishedProperties();
  const propertyPages: MetadataRoute.Sitemap = properties.map((property) => ({
    url: `${siteUrl}/property/${property.id}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...basePages, ...propertyPages];
}
