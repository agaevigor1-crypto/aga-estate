import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PropertyGallery from "../PropertyGallery";
import { getPublishedPropertyById } from "../../lib/public-properties";

export const dynamic = 'force-dynamic';

const siteUrl = "https://www.agaestate.uz";


type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const property = await getPublishedPropertyById(id);

  if (!property) return { title: "РћР±СЉРµРєС‚ РЅРµ РЅР°Р№РґРµРЅ | A.G.A. Estate" };

  const canonicalUrl = `${siteUrl}/property/${property.id}`;
  const description = property.description || `${property.title}. РќРµРґРІРёР¶РёРјРѕСЃС‚СЊ РІ РўР°С€РєРµРЅС‚Рµ.`;

  return {
    title: `${property.title} вЂ” РЅРµРґРІРёР¶РёРјРѕСЃС‚СЊ РІ РўР°С€РєРµРЅС‚Рµ`,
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
  const currencyLabel = property.currency === "USD" ? "Сѓ.Рµ." : property.currency;

  const facts: [string, string][] = [
    ["РљР°С‚РµРіРѕСЂРёСЏ", property.category === "rent" ? "РђСЂРµРЅРґР°" : property.category === "newbuild" ? "РќРѕРІРѕСЃС‚СЂРѕР№РєР°" : property.category === "houses" ? "Р”РѕРј" : "РџСЂРѕРґР°Р¶Р°"],
    ["РљРѕРјРЅР°С‚С‹", property.rooms ? String(property.rooms) : "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["РџР»Р°РЅРёСЂРѕРІРєР°", property.layout || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["РџР»РѕС‰Р°РґСЊ", property.area ? `${property.area} РјВІ` : "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["Р­С‚Р°Р¶", property.floor ? `${property.floor}${property.totalFloors ? ` РёР· ${property.totalFloors}` : ""}` : "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["РЎРѕСЃС‚РѕСЏРЅРёРµ", property.renovation || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["Р–РёР»РѕР№ РєРѕРјРїР»РµРєСЃ", property.complex || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["Р Р°Р№РѕРЅ", property.district || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["РђРґСЂРµСЃ", property.address || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
    ["РћСЂРёРµРЅС‚РёСЂ", property.landmark || "РќРµ СѓРєР°Р·Р°РЅРѕ"],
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
            <Link href="/">Р“Р»Р°РІРЅР°СЏ</Link>
            <Link href="/catalog">РљР°С‚Р°Р»РѕРі</Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <Link href="/catalog" className="text-sm text-[#8b304c] hover:underline">
          в†ђ Р’РµСЂРЅСѓС‚СЊСЃСЏ РІ РєР°С‚Р°Р»РѕРі
        </Link>

        <div className="mt-6 rounded-2xl bg-[#28171e] p-8 text-white">
          {property.complex && <p className="text-sm text-white/70">{property.complex}</p>}
          <h1 className="mt-3 text-3xl font-bold md:text-4xl">{property.title}</h1>
          {property.landmark && <p className="mt-4 text-white/75">{property.landmark}</p>}
          <p className="mt-6 text-3xl font-bold">
            {property.price.toLocaleString("ru-RU")} {currencyLabel}
          </p>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <PropertyGallery photos={property.photos} title={property.title} />
          <div>
            <h2 className="text-2xl font-bold">РҐР°СЂР°РєС‚РµСЂРёСЃС‚РёРєРё РѕР±СЉРµРєС‚Р°</h2>
            <div className="mt-5 divide-y divide-gray-200 border-y border-gray-200">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-4">
                  <span className="text-gray-500">{label}</span>
                  <span className="text-right font-semibold">{value}</span>
                </div>
              ))}
            </div>
            <a
              href="tel:+998887519999"
              className="mt-7 block rounded-xl bg-[#8b304c] px-6 py-4 text-center font-semibold text-white hover:bg-[#70243c]"
            >
              РЎРІСЏР·Р°С‚СЊСЃСЏ СЃ Р°РіРµРЅС‚СЃС‚РІРѕРј
            </a>
          </div>
        </div>

        {property.description && (
          <section className="mt-12">
            <h2 className="text-2xl font-bold">РћРїРёСЃР°РЅРёРµ РѕР±СЉРµРєС‚Р°</h2>
            <p className="mt-4 max-w-3xl whitespace-pre-line leading-7 text-gray-600">
              {property.description}
            </p>
          </section>
        )}
      </section>

      <footer className="mt-16 bg-[#28171e] px-6 py-8 text-center text-white">
        <p className="font-bold tracking-widest">A.G.A. ESTATE</p>
        <p className="mt-2 text-sm text-white/70">Р’Р°С€ РЅР°РґС‘Р¶РЅС‹Р№ РїР°СЂС‚РЅС‘СЂ РІ РЅРµРґРІРёР¶РёРјРѕСЃС‚Рё РўР°С€РєРµРЅС‚Р°.</p>
        <p className="mt-3 text-sm">В© 2026 A.G.A. Estate</p>
      </footer>
    </main>
  );
}


