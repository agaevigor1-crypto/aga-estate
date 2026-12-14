import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import { getPublishedProperties } from "../lib/public-properties";
import { getDistrictListings, tashkentDistricts } from "../lib/districts";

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
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <section className="bg-[#28171e] px-6 py-12 text-white">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-4xl">Недвижимость по районам Ташкента</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#dfcbd1]">Выберите район, чтобы посмотреть опубликованные объявления A.G.A. Estate. Подборки показывают доступные сейчас объекты и обновляются вместе с каталогом.</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {districts.map((district) => (
            <Link key={district.slug} href={`/rayony/${district.slug}`} className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#b77a8c] hover:shadow-md">
              <h2 className="text-xl font-semibold">{district.name} район</h2>
              <p className="mt-2 text-sm text-[#806b74]">{district.listings.length} {district.listings.length === 1 ? "объявление" : district.listings.length < 5 ? "объявления" : "объявлений"}</p>
              <span className="mt-4 inline-block text-sm font-semibold text-[#8b304c]">Смотреть объекты →</span>
            </Link>
          ))}
        </div>
        {districts.length === 0 && <p className="rounded-xl bg-white p-8 text-[#806b74]">Опубликованных объявлений с указанным районом пока нет. Откройте <Link className="text-[#8b304c] underline" href="/catalog">общий каталог</Link>.</p>}
      </section>
    </main>
  );
}
