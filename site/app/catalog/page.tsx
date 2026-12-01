import type { Metadata } from "next";
import CatalogClient from "./CatalogClient";
import { getPublishedProperties } from "../lib/public-properties";

export const dynamic = 'force-dynamic';

const siteUrl = "https://www.agaestate.uz";


export const metadata: Metadata = {
  title: "Каталог недвижимости в Ташкенте — квартиры, аренда, новостройки и дома",
  description:
    "Выберите недвижимость в Ташкенте: квартиры на продажу и в аренду, новостройки и частные дома. Каталог предложений A.G.A. Estate.",
  alternates: { canonical: "/catalog" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/catalog`,
    title: "Каталог недвижимости в Ташкенте | A.G.A. Estate",
    description:
      "Квартиры на продажу и в аренду, новостройки и дома в Ташкенте.",
  },
  twitter: {
    card: "summary",
    title: "Каталог недвижимости в Ташкенте | A.G.A. Estate",
    description: "Предложения по продаже и аренде недвижимости в Ташкенте.",
  },
};

type SearchParams = Promise<{
  category?: string;
  district?: string;
}>;

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [properties, query] = await Promise.all([
    getPublishedProperties(),
    searchParams,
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
      <CatalogClient
        properties={properties}
        initialCategory={query.category ?? "all"}
        initialDistrict={query.district ?? ""}
      />
    </>
  );
}


