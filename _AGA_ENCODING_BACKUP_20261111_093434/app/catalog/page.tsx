import type { Metadata } from "next";
import CatalogClient from "./CatalogClient";
import { getPublishedProperties } from "../lib/public-properties";

export const dynamic = 'force-dynamic';

const siteUrl = "https://www.agaestate.uz";


export const metadata: Metadata = {
  title: "РљР°С‚Р°Р»РѕРі РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РІ РўР°С€РєРµРЅС‚Рµ вЂ” РєРІР°СЂС‚РёСЂС‹, Р°СЂРµРЅРґР°, РЅРѕРІРѕСЃС‚СЂРѕР№РєРё Рё РґРѕРјР°",
  description:
    "Р’С‹Р±РµСЂРёС‚Рµ РЅРµРґРІРёР¶РёРјРѕСЃС‚СЊ РІ РўР°С€РєРµРЅС‚Рµ: РєРІР°СЂС‚РёСЂС‹ РЅР° РїСЂРѕРґР°Р¶Сѓ Рё РІ Р°СЂРµРЅРґСѓ, РЅРѕРІРѕСЃС‚СЂРѕР№РєРё Рё С‡Р°СЃС‚РЅС‹Рµ РґРѕРјР°. РљР°С‚Р°Р»РѕРі РїСЂРµРґР»РѕР¶РµРЅРёР№ A.G.A. Estate.",
  alternates: { canonical: "/catalog" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/catalog`,
    title: "РљР°С‚Р°Р»РѕРі РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РІ РўР°С€РєРµРЅС‚Рµ | A.G.A. Estate",
    description:
      "РљРІР°СЂС‚РёСЂС‹ РЅР° РїСЂРѕРґР°Р¶Сѓ Рё РІ Р°СЂРµРЅРґСѓ, РЅРѕРІРѕСЃС‚СЂРѕР№РєРё Рё РґРѕРјР° РІ РўР°С€РєРµРЅС‚Рµ.",
  },
  twitter: {
    card: "summary",
    title: "РљР°С‚Р°Р»РѕРі РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РІ РўР°С€РєРµРЅС‚Рµ | A.G.A. Estate",
    description: "РџСЂРµРґР»РѕР¶РµРЅРёСЏ РїРѕ РїСЂРѕРґР°Р¶Рµ Рё Р°СЂРµРЅРґРµ РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РІ РўР°С€РєРµРЅС‚Рµ.",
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
    name: "РљР°С‚Р°Р»РѕРі РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РІ РўР°С€РєРµРЅС‚Рµ",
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


