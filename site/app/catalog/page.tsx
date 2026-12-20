import { feed } from "../market/server";
import type { Metadata } from "next";
import { getPropertyNews } from "../lib/property-news-feed";
import CatalogClient from "./CatalogClient";
import { getPublishedProperties } from "../lib/public-properties";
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

export default async function CatalogPage() {
  const { offerIds } = getNewYearCampaign();
  const [properties, news, market] = await Promise.all([
    getPublishedProperties(),
    getPropertyNews(),feed(),
  ]);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Каталог недвижимости в Ташкенте",
    url: `${siteUrl}/catalog`,
    inLanguage: "ru-UZ",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: properties.length,
      itemListElement: properties.map((property, index) => ({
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
      <CatalogClient market={market}
        properties={properties}
        latestNews={news.slice(0, 3)}
        newYearOfferIds={offerIds}
      />
    </>
  );
}


