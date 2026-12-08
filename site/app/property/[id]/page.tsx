import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PropertyGallery from "../PropertyGallery";
import { getPublishedPropertyById } from "../../lib/public-properties";
import { getUrgencyOption } from "../../lib/urgency";
import ContactButton from "./ContactButton";
export const dynamic = 'force-dynamic';

const siteUrl = "https://www.agaestate.uz";


type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const property = await getPublishedPropertyById(id);

  if (!property) return { title: "Объект не найден | A.G.A. Estate" };

  const canonicalUrl = `${siteUrl}/property/${property.id}`;
  const description = property.description || `${property.title}. Недвижимость в Ташкенте.`;

  return {
    title: `${property.title} — недвижимость в Ташкенте`,
    description: description.slice(0, 300),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      title: `${property.title} | A.G.A. Estate`,
      description: description.slice(0, 300),
      url: canonicalUrl,
      images: property.photos.map((photo) => ({ url: photo, alt: property.title })),
    },
    twitter: {
      card: property.photos.length > 0 ? "summary_large_image" : "summary",
      title: `${property.title} | A.G.A. Estate`,
      description: description.slice(0, 300),
    },
  };
}

export default async function PropertyPage({ params }: PageProps) {
  const { id } = await params;
  const property = await getPublishedPropertyById(id);
  if (!property) notFound();

  const canonicalUrl = `${siteUrl}/property/${property.id}`;
  const currencyCode = property.currency === "USD" ? "USD" : property.currency;
  const currencyLabel = property.currency === "USD" ? "у.е." : property.currency;

  const facts: [string, string][] = [
    ["Категория", property.category === "rent" ? "Аренда" : property.category === "newbuild" ? "Новостройка" : property.category === "houses" ? "Дом" : "Продажа"],
    ["Комнаты", property.rooms ? String(property.rooms) : "Не указано"],
    ["Планировка", property.layout || "Не указано"],
    ["Площадь", property.area ? `${property.area} м²` : "Не указано"],
    ["Этаж", property.floor ? `${property.floor}${property.totalFloors ? ` из ${property.totalFloors}` : ""}` : "Не указано"],
    ["Состояние", property.renovation || "Не указано"],
    ["Жилой комплекс", property.complex || "Не указано"],
    ["Район", property.district || "Не указано"],
    ["Адрес", property.address || "Не указано"],
    ["Ориентир", property.landmark || "Не указано"],
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@type": property.category === "houses" ? "House" : "Apartment",
    "@id": `${canonicalUrl}#property`,
    name: property.title,
    description: property.description,
    url: canonicalUrl,
    image: property.photos,
    floorSize: property.area
      ? { "@type": "QuantitativeValue", value: property.area, unitCode: "MTK" }
      : undefined,
    numberOfRooms: property.rooms || undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Tashkent",
      addressCountry: "UZ",
      streetAddress: property.address || undefined,
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      price: property.price,
      priceCurrency: currencyCode,
      availability: "https://schema.org/InStock",
      seller: { "@id": `${siteUrl}/#organization` },
    },
  };

  return (
    <main className="min-h-screen bg-white text-[#28171e]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <header className="border-b border-[#eadde1] px-6 py-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="text-2xl font-bold tracking-widest text-[#781e38]">
            A.G.A.<span className="block text-[9px] tracking-[0.55em]">ESTATE</span>
          </Link>
          <nav className="flex gap-6 text-sm">
            <Link href="/">Главная</Link>
            <Link href="/catalog">Каталог</Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <Link href="/catalog" className="text-sm text-[#8b304c] hover:underline">
          ← Вернуться в каталог
        </Link>

        <div className="mt-6 rounded-2xl bg-[#28171e] p-8 text-white">
          {property.complex && <p className="text-sm text-white/70">{property.complex}</p>}
          {property.urgency && (
            <span className={"mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold " + getUrgencyOption(property.urgency).badgeClasses}>
              Срочность: {getUrgencyOption(property.urgency).label}
            </span>
          )}
          <h1 className="mt-3 text-3xl font-bold md:text-4xl">{property.title}</h1>
          {property.landmark && <p className="mt-4 text-white/75">{property.landmark}</p>}
          <p className="mt-6 text-3xl font-bold">
            {property.price.toLocaleString("ru-RU")} {currencyLabel}
          </p>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <PropertyGallery photos={property.photos} title={property.title} />
          <div>
            <h2 className="text-2xl font-bold">Характеристики объекта</h2>
            <div className="mt-5 divide-y divide-gray-200 border-y border-gray-200">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-4">
                  <span className="text-gray-500">{label}</span>
                  <span className="text-right font-semibold">{value}</span>
                </div>
              ))}
            </div>
                        {property.sellerPhone ? (
<ContactButton phone={property.sellerPhone} />
            ) : (
              <p className="mt-7 rounded-xl bg-gray-100 px-6 py-4 text-center text-sm text-gray-500">
                Телефон продавца не указан
              </p>
            )}
          </div>
        </div>

        {property.description && (
          <section className="mt-12">
            <h2 className="text-2xl font-bold">Описание объекта</h2>
            <p className="mt-4 max-w-3xl whitespace-pre-line leading-7 text-gray-600">
              {property.description}
            </p>
          </section>
        )}
      </section>

      <footer className="mt-16 bg-[#28171e] px-6 py-8 text-center text-white">
        <p className="font-bold tracking-widest">A.G.A. ESTATE</p>
        <p className="mt-2 text-sm text-white/70">Ваш надёжный партнёр в недвижимости Ташкента.</p>
        <p className="mt-3 text-sm">© 2026 A.G.A. Estate</p>
      </footer>
    </main>
  );
}


