import type { Metadata } from "next";
import CatalogClient from "./CatalogClient";
import { properties } from "../lib/properties";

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

const catalogStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Главная", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Каталог недвижимости", item: `${siteUrl}/catalog` },
      ],
    },
    {
      "@type": "CollectionPage",
      "@id": `${siteUrl}/catalog#page`,
      name: "Каталог недвижимости в Ташкенте",
      url: `${siteUrl}/catalog`,
      inLanguage: "ru-UZ",
      mainEntity: {
        "@type": "ItemList",
        "@id": `${siteUrl}/catalog#properties`,
        numberOfItems: properties.length,
        itemListElement: properties.map((property, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: property.title,
          url: `${siteUrl}/property/${property.id}`,
        })),
      },
    },
  ],
};

export default function CatalogPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(catalogStructuredData).replace(/</g, "\\u003c"),
        }}
      />
      <CatalogClient />
    </>
  );
}
