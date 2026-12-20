import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedProperties } from "../lib/public-properties";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText, districtText } from "../lib/site-language";
import { getDistrictListings, tashkentDistricts } from "../lib/districts";
import { NewYearHeroDecor } from "../components/NewYearDecor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Недвижимость по районам Ташкента — A.G.A. Estate",
  description: "Актуальные опубликованные предложения недвижимости по районам Ташкента. Выберите район, чтобы посмотреть объекты, фотографии, цены и характеристики.",
  alternates: { canonical: "/rayony" },
  openGraph: {
    type: "website",
    url: "https://www.agaestate.uz/rayony",
    title: "Недвижимость по районам Ташкента | A.G.A. Estate",
    description: "Каталог актуальных предложений недвижимости по районам Ташкента.",
  },
};

export default async function DistrictDirectoryPage() {
  const language = await getSiteLanguage();
  const properties = await getPublishedProperties();
  const districts = tashkentDistricts
    .map((district) => ({ ...district, listings: getDistrictListings(properties, district) }))
    .filter((district) => district.listings.length > 0);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Недвижимость по районам Ташкента",
    url: "https://www.agaestate.uz/rayony",
    inLanguage: "ru-UZ",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: districts.length,
      itemListElement: districts.map((district, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: district.name + " район",
        url: `https://www.agaestate.uz/rayony/${district.slug}`,
      })),
    },
  };

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <section className="aga-winter-hero bg-[#28171e] px-6 py-12 text-white">
        <NewYearHeroDecor />
        <div className="relative z-[2] mx-auto max-w-6xl">
          <p className="text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-4xl">{siteText(language, "Недвижимость по районам Ташкента", "Toshkent tumanlari bo‘yicha ko‘chmas mulk", "Properties by Tashkent district")}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#dfcbd1]">{siteText(language, "Выберите район, чтобы посмотреть опубликованные объявления A.G.A. Estate. Подборки показывают доступные сейчас объекты и обновляются вместе с каталогом.", "A.G.A. Estate e’lonlarini ko‘rish uchun tumanni tanlang. Ro‘yxat mavjud obyektlar bilan yangilanadi.", "Choose a district to browse published A.G.A. Estate listings. Available properties are kept up to date with the catalog.")}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {districts.map((district) => (
            <Link key={district.slug} href={`/rayony/${district.slug}`} className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#b77a8c] hover:shadow-md">
              <h2 className="text-xl font-semibold">{districtText(language, district.name)} {siteText(language, "район", "tumani", "District")}</h2>
              <p className="mt-2 text-sm text-[#806b74]">{district.listings.length} {siteText(language, "объявлений", "e’lon", "listings")}</p>
              <span className="mt-4 inline-block text-sm font-semibold text-[#8b304c]">{siteText(language, "Смотреть объекты", "Obyektlarni ko‘rish", "View properties")} →</span>
            </Link>
          ))}
        </div>
        {districts.length === 0 && <p className="rounded-xl bg-white p-8 text-[#806b74]">{siteText(language, "Опубликованных объявлений с указанным районом пока нет. Откройте", "Hozircha bu tuman bo‘yicha e’lonlar yo‘q. Umumiy katalogni oching:", "No published listings are available for these districts yet. Open the")} <Link className="text-[#8b304c] underline" href="/catalog">{siteText(language, "общий каталог", "umumiy katalog", "full catalog")}</Link>.</p>}
      </section>
    </main>
  );
}
