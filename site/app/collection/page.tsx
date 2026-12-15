import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import { getPublishedProperties } from "../lib/public-properties";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata: Metadata = { title: "Подборка недвижимости", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CollectionPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ids } = await searchParams;
  const language = await getSiteLanguage();
  const requested = typeof ids === "string" && ids.length <= 800
    ? Array.from(new Set(ids.split(",").filter((id) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)))).slice(0, 20)
    : [];
  const properties = requested.length ? await getPublishedProperties(undefined, requested) : [];
  const byId = new Map(properties.map((property) => [property.id, property]));
  return (
    <main className="min-h-screen bg-[#faf7f7]">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-semibold sm:text-5xl">{siteText(language, "Подборка недвижимости", "Ko‘chmas mulk tanlovi", "Property collection")}</h1>
        {properties.length ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {requested.map((id) => {
              const property = byId.get(id);
              if (!property) return null;
              return <li key={id}>
                <Link href={`/property/${id}`} className="block overflow-hidden rounded-2xl border border-[#eadde1] bg-white hover:shadow-sm">
                  {property.photos[0] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={property.photos[0]} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                  )}
                  <div className="p-4">
                    <h2 className="font-semibold">{property.title}</h2>
                    <p className="mt-1 font-semibold text-[#781e38]">{property.price.toLocaleString("ru-RU")} {property.currency}</p>
                    <p className="text-sm text-[#6c525d]">{[property.district, property.area > 0 && `${property.area} м²`].filter(Boolean).join(" · ")}</p>
                  </div>
                </Link>
              </li>;
            })}
          </ul>
        ) : <p className="mt-4">{siteText(language, "В этой подборке сейчас нет опубликованных объектов.", "Bu tanlovda hozircha e’lon qilingan obyektlar yo‘q.", "There are no published properties in this collection yet.")}</p>}
        {properties.length > 0 && properties.length < requested.length && <p className="mt-4 text-sm">{siteText(language, "Часть объектов уже недоступна.", "Ayrim obyektlar endi mavjud emas.", "Some properties are no longer available.")}</p>}
        <Link href="/catalog" className="mt-6 inline-block font-semibold text-[#781e38] underline">{siteText(language, "Перейти в каталог", "Katalogga o‘tish", "Go to listings")}</Link>
      </section>
    </main>
  );
}
