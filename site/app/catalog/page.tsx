import type { Metadata } from "next";
import { getPropertyNews } from "../lib/property-news-feed";
import CatalogClient from "./CatalogClient";
import { getPublishedProperties } from "../lib/public-properties";
import { getCatalogOverview, getCatalogPage, type CatalogPage as ListingPage } from "../lib/catalog-server";
import { catalogQuery, readFilters } from "./filters";
import { getNewYearCampaign } from "../lib/new-year-2027";

export const dynamic = 'force-dynamic';

const siteUrl = "https://www.agaestate.uz";


export const metadata: Metadata = {
  title: "Каталог недвижимости в Ташкенте — продажа, аренда, новостройки, дома и коммерция",
  description:
    "Квартиры на продажу и в аренду, новостройки, дома и коммерческие помещения в Ташкенте. Каталог A.G.A. Estate.",
  alternates: { canonical: "/catalog" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/catalog`,
    title: "Каталог недвижимости в Ташкенте | A.G.A. Estate",
    description:
      "Квартиры на продажу и в аренду, новостройки, дома и коммерческие помещения в Ташкенте.",
  },
  twitter: {
    card: "summary",
    title: "Каталог недвижимости в Ташкенте | A.G.A. Estate",
    description: "Продажа и аренда квартир, домов, новостроек и коммерческих помещений в Ташкенте.",
  },
};

async function firstPage(...args: Parameters<typeof getCatalogPage>): Promise<ListingPage & { failed?: boolean }> {
  try {
    return await getCatalogPage(...args);
  } catch (error) {
    console.error("A.G.A Estate: failed to load catalog", error);
    return { items: [], next: null, count: 0, exact: true, failed: true };
  }
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const requested = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) requested.set(key, first);
  }
  const { offerIds } = getNewYearCampaign();
  const offersPromise = offerIds.length
    ? getPublishedProperties(undefined, offerIds).then((properties) => properties.map(({ id }) => id))
    : Promise.resolve([]);
  const query = catalogQuery(requested);
  const filters = readFilters(requested);
  // Only the New Year filter needs the published offer IDs before fetching listings.
  const pagePromise = requested.get("newYear") === "1"
    ? offersPromise.then((offers) => firstPage(filters, 0, offers.length ? offers : undefined))
    : firstPage(filters, 0, undefined);
  const [page, overview, news, offers] = await Promise.all([
    pagePromise,
    getCatalogOverview(),
    getPropertyNews(),
    offersPromise,
  ]);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Каталог недвижимости в Ташкенте",
    url: `${siteUrl}/catalog`,
    inLanguage: "ru-UZ",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: page.items.length,
      itemListElement: page.items.map((property, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: property.title,
        url: `${siteUrl}/property/${property.id}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <CatalogClient
        initial={{ query, page }}
        overview={overview}
        latestNews={news.slice(0, 3)}
        newYearOfferIds={offers}
      />
    </>
  );
}


