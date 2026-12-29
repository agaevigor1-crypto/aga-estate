import type { MetadataRoute } from "next";
import { getCatalogOverview, getLandingStats, getPublishedIds } from "./lib/catalog-server";
import { articles, journalPath } from "./guides/zhurnal/journal";
import { tashkentDistricts } from "./lib/districts";
import { landingIndexed, landingPath, landings } from "./lib/landing";

export const revalidate = 3600;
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
    { url: siteUrl + journalPath, changeFrequency: "weekly", priority: 0.7 },
    ...articles.map(({ slug }) => ({ url: siteUrl + journalPath + "/" + slug, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: siteUrl + "/guides/ekzamen-rieltora", changeFrequency: "monthly", priority: 0.5 },
    { url: siteUrl + "/guides/checklist-osmotra-kvartiry", changeFrequency: "monthly", priority: 0.6 },
  ];

  const [ids, { districtCounts }, stats] = await Promise.all([getPublishedIds(), getCatalogOverview(), getLandingStats()]);
  const landingPages: MetadataRoute.Sitemap = [
    { url: siteUrl + landingPath, changeFrequency: "daily", priority: 0.9 },
    ...landings.filter((landing) => landingIndexed(landing, stats?.[landing.slug]?.count ?? 0))
      .map(({ slug }) => ({ url: siteUrl + landingPath + "/" + slug, changeFrequency: "daily" as const, priority: 0.9 })),
  ];
  const propertyPages: MetadataRoute.Sitemap = ids.map((id) => ({
    url: siteUrl + "/property/" + id,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  const districtPages: MetadataRoute.Sitemap = tashkentDistricts
    .filter((district) => districtCounts[district.slug] > 0)
    .map((district) => ({
      url: siteUrl + "/rayony/" + district.slug,
      changeFrequency: "daily",
      priority: 0.7,
    }));

  return [...basePages, ...landingPages, ...districtPages, ...propertyPages];
}
