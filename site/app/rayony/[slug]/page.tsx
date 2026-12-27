import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDistrictCards } from "../../lib/catalog-server";
import { tashkentDistricts } from "../../lib/districts";
import { listingDisplayTitle } from "../../lib/listing-display";
import { getSiteLanguage } from "../../lib/site-language-server";
import { districtText, siteText } from "../../lib/site-language";
import { NewYearHeroDecor } from "../../components/NewYearDecor";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

const getDistrictData = cache(async (slug: string) => {
  const district = tashkentDistricts.find((item) => item.slug === slug);
  if (!district) return null;
  const { items, count, exact } = await getDistrictCards(district);
  return { district, listings: items, total: exact ? String(count) : `${count}+` };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getDistrictData(slug);
  if (!data) return { title: "Район не найден — A.G.A. Estate", robots: { index: false, follow: true } };
  const { district, listings, total } = data;
  const description = `Опубликованные объявления недвижимости в ${district.inName} районе Ташкента: ${total} актуальных ${listings.length === 1 ? "объект" : "объектов"}. Фото, цены и характеристики в A.G.A. Estate.`;
  return {
    title: `Недвижимость в ${district.inName} районе Ташкента — A.G.A. Estate`,
    description,
    alternates: { canonical: `/rayony/${district.slug}` },
    robots: listings.length ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      type: "website",
      url: `https://www.agaestate.uz/rayony/${district.slug}`,
      title: `Недвижимость в ${district.inName} районе Ташкента | A.G.A. Estate`,
      description,
    },
  };
}

export default async function DistrictPage({ params }: PageProps) {
  const { slug } = await params;
  const language = await getSiteLanguage();
  const data = await getDistrictData(slug);
  if (!data) notFound();
  const { district, listings, total } = data;
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: "https://www.agaestate.uz" },
      { "@type": "ListItem", position: 2, name: "Районы", item: "https://www.agaestate.uz/rayony" },
      { "@type": "ListItem", position: 3, name: district.name + " район", item: "https://www.agaestate.uz/rayony/" + district.slug },
    ],
  };
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Недвижимость в ${district.inName} районе Ташкента`,
    url: `https://www.agaestate.uz/rayony/${district.slug}`,
    inLanguage: "ru-UZ",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: listings.length,
      itemListElement: listings.map((property, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: listingDisplayTitle(property),
        url: `https://www.agaestate.uz/property/${property.id}`,
      })),
    },
  };

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData).replace(/</g, "\\u003c") }} />
      <section className="aga-winter-hero bg-[#28171e] px-6 py-12 text-white">
        <NewYearHeroDecor />
        <div className="relative z-[2] mx-auto max-w-6xl">
          <nav aria-label="Хлебные крошки" className="text-sm text-[#e0b3bf]">
            <ol className="flex flex-wrap items-center gap-2">
              <li><Link href="/" className="underline underline-offset-4">{siteText(language, "Главная", "Bosh sahifa", "Home")}</Link></li>
              <li aria-hidden="true">›</li>
              <li><Link href="/rayony" className="underline underline-offset-4">{siteText(language, "Все районы", "Barcha tumanlar", "All districts")}</Link></li>
              <li aria-hidden="true">›</li>
              <li aria-current="page">{districtText(language, district.name)} {siteText(language, "район", "tumani", "District")}</li>
            </ol>
          </nav>
          <p className="mt-5 text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-4xl">{siteText(language, `Недвижимость в ${district.inName} районе Ташкента`, `Toshkent ${districtText(language, district.name)} tumanidagi ko‘chmas mulk`, `Properties in ${districtText(language, district.name)}`)}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#dfcbd1]">{siteText(language, "Опубликованные объявления A.G.A. Estate в этом районе. Смотрите цену, площадь, этаж и фотографии каждого объекта.", "Bu tumandagi A.G.A. Estate e’lonlari. Har bir obyektning narxi, maydoni, qavati va suratlarini ko‘ring.", "Published A.G.A. Estate listings in this district. View each property’s price, area, floor and photos.")}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{siteText(language, "Объекты в районе", "Tumandagi obyektlar", "Properties in this district")}</h2>
          <span className="text-sm text-[#806b74]">{siteText(language, "Найдено:", "Topildi:", "Found:")} {total}</span>
        </div>
        {listings.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((property) => (
              <article key={property.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white shadow-sm">
                <Link href={`/property/${property.id}`} className="block">
                  <div className="aspect-[5/4] bg-[#f3eaed]">
                    {property.photos[0] ? <img src={property.photos[0]} alt={listingDisplayTitle(property)} className="h-full w-full object-contain" loading="lazy" /> : <div className="flex h-full items-center justify-center text-sm text-[#806b74]">{siteText(language, "Фотографии пока не добавлены", "Hozircha suratlar yo‘q", "No photos yet")}</div>}
                  </div>
                  <div className="p-4">
                    <p className="text-xl font-bold">{property.price.toLocaleString("ru-RU")} {property.currency === "USD" ? "у.е." : property.currency}</p>
                    <h3 className="mt-1 line-clamp-2 text-base font-semibold">{listingDisplayTitle(property)}</h3>
                    <p className="mt-2 text-sm text-[#806b74]">{[property.rooms > 0 ? `${property.rooms} ${siteText(language, "комн.", "xona", "rooms")}` : "", property.area > 0 ? `${property.area} м²` : "", property.floor > 0 ? `${property.floor}/${property.totalFloors || "—"} ${siteText(language, "этаж", "qavat", "floor")}` : ""].filter(Boolean).join(" · ")}</p>
                    <span className="mt-3 inline-block text-sm font-semibold text-[#8b304c]">{siteText(language, "Подробнее об объекте", "Obyekt haqida batafsil", "View property details")}</span>
                  </div>
                </Link>
              </article>
            ))}
            {String(listings.length) !== total && <Link href={`/catalog?region=tashkent-city&district=${district.slug}`} className="grid min-h-32 place-items-center rounded-2xl border border-[#781e38] bg-white p-6 text-center font-semibold text-[#781e38]">{siteText(language, "Смотреть все объекты района", "Tumandagi barcha obyektlar", "View all properties in this district")}</Link>}
          </div>
        ) : (
          <div className="rounded-xl bg-white p-8 text-center text-[#806b74]">
            {siteText(language, "Сейчас нет опубликованных объявлений с указанным районом.", "Bu tuman bo‘yicha e’lonlar hozircha mavjud emas.", "There are no published listings in this district right now.")} <Link className="text-[#8b304c] underline" href="/catalog">{siteText(language, "Перейти в каталог", "Katalogga o‘tish", "Go to listings")}</Link>.
          </div>
        )}
      </section>
    </main>
  );
}
