import { monthlyPayment } from "../../mortgage/mortgage-rules";
import PropertyMap from "../../components/PropertyMap";
import { locationText } from "../../lib/location";
import ListingVotes from "../../components/ListingVotes";
import type { Metadata } from "next";
import Link from "next/link";
import FavoriteButton from "../../account/FavoriteButton";
import { notFound } from "next/navigation";
import { getPublishedPropertyById } from "../../lib/public-properties";
import { getUrgencyOption } from "../../lib/urgency";
import ContactButton from "./ContactButton";
import { telegramChannel } from "../../lib/social-links";
import ListingOutbox from "../../components/ListingOutbox";
import ShareListing from "../../components/ShareListing";
import { cleanListingAddress, cleanListingLandmark, listingDisplayTitle } from "../../lib/listing-display";
import { getTashkentDistrict } from "../../lib/districts";
import { getSiteLanguage } from "../../lib/site-language-server";
import { siteText } from "../../lib/site-language";
import { getNewYearCampaign } from "../../lib/new-year-2027";
import { NewYearRibbon } from "../../components/NewYear2027";
export const dynamic = 'force-dynamic';
import { pricePerSotka } from "../../lib/sotka";

const siteUrl = "https://www.agaestate.uz";


type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const property = await getPublishedPropertyById(id);

  if (!property) return { title: "Объект не найден | A.G.A. Estate" };

  const canonicalUrl = `${siteUrl}/property/${property.id}`;
  const dealLabel = property.dealType === "rent" ? "Аренда" : "Продажа";
  const propertyKind =
    property.propertyType === "commercial"
      ? "коммерческое помещение"
      : property.propertyType === "houses"
        ? "дом"
        : property.propertyType === "newbuild"
          ? "квартира в новостройке"
          : "квартира";
  const location =
    property.complex.replace(/^\s*ЖК\s*/i, "").trim() ||
    property.district ||
    cleanListingAddress(property.address) ||
    "Недвижимость";
  const titleKind = property.rooms > 0 && property.propertyType !== "commercial"
    ? `${property.rooms}-комнатная ${propertyKind}`
    : propertyKind;
  const title = `${dealLabel}: ${titleKind} · ${location}${property.area > 0 ? ` · ${property.area} м²` : ""}`;
  const facts = [
    property.rooms > 0 ? `Комнат: ${property.rooms}` : null,
    property.area > 0 ? `Площадь ${property.area} м²` : null,
    property.floor > 0
      ? `Этаж ${property.floor}${property.totalFloors > 0 ? ` из ${property.totalFloors}` : ""}`
      : null,
    locationText(property.district,"RU") || null,
    property.complex ? `ЖК ${property.complex.replace(/^\s*ЖК\s*/i, "").trim()}` : null,
    cleanListingAddress(property.address) || null,
    property.renovation ? `Состояние: ${property.renovation}` : null,
  ].filter(Boolean);
  const currencyLabel = property.currency === "USD" ? "у.е." : property.currency;
  const price = `${property.price.toLocaleString("ru-RU")} ${currencyLabel}`;
  const description = [
    `${dealLabel}: ${propertyKind}`,
    ...facts,
  ].join(". ") + `. Цена — ${price}; фотографии, характеристики и контакты для уточнения деталей.`;

  return {
    title,
    description: description.slice(0, 300),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      title: `${title} | A.G.A. Estate`,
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
  const language = await getSiteLanguage();
  const property = await getPublishedPropertyById(id);
  if (!property) notFound();

  const canonicalUrl = `${siteUrl}/property/${property.id}`;
  const district = getTashkentDistrict(property);
  const breadcrumbItems = [
    { name: "Главная", item: siteUrl },
    { name: "Каталог недвижимости", item: `${siteUrl}/catalog` },
    ...(district ? [{ name: `${district.name} район`, item: `${siteUrl}/rayony/${district.slug}` }] : []),
    { name: listingDisplayTitle(property), item: canonicalUrl },
  ].map((item, index) => ({ "@type": "ListItem", position: index + 1, ...item }));
  const breadcrumbData = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: breadcrumbItems };
  const currencyCode = property.currency === "USD" ? "USD" : property.currency;
  const currencyLabel = property.currency === "USD" ? "у.е." : property.currency;

  const facts: [string, string][] = [
    [siteText(language, "Категория", "Toifa", "Category"), (property.dealType === "rent" ? siteText(language, "Аренда", "Ijara", "Rent") : siteText(language, "Продажа", "Sotuv", "For sale")) + " · " + (property.propertyType === "commercial" ? siteText(language, "Коммерческое помещение", "Tijorat binosi", "Commercial property") : property.propertyType === "newbuild" ? siteText(language, "Новостройка", "Yangi qurilish", "New build") : property.propertyType === "houses" ? siteText(language, "Дом", "Hovli", "House") : siteText(language, "Квартира", "Kvartira", "Apartment"))],
    [siteText(language, "Комнаты", "Xonalar", "Bedrooms"), property.rooms ? String(property.rooms) : siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Планировка", "Reja", "Layout"), property.layout || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Площадь", "Maydon", "Area"), property.area ? `${property.area} m²` : siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Этаж", "Qavat", "Floor"), property.floor ? `${property.floor}${property.totalFloors ? ` ${siteText(language, "из", "dan", "of")} ${property.totalFloors}` : ""}` : siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Состояние", "Holati", "Condition"), property.renovation || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Жилой комплекс", "Turar joy majmuasi", "Residential complex"), property.complex || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Местоположение", "Joylashuv", "Location"), locationText(property.district,language) || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Адрес", "Manzil", "Address"), cleanListingAddress(property.address) || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
    [siteText(language, "Ориентир", "Mo‘ljal", "Landmark"), cleanListingLandmark(property.landmark) || siteText(language, "Не указано", "Ko‘rsatilmagan", "Not specified")],
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@type": property.propertyType === "commercial" ? "RealEstateListing" : property.propertyType === "houses" ? "House" : "Apartment",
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData).replace(/</g, "\\u003c") }} />

      <section className="mx-auto max-w-7xl px-6 py-10">
        <nav aria-label="Хлебные крошки" className="mb-2 text-sm text-[#806b74]">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="hover:text-[#8b304c] hover:underline">{siteText(language, "Главная", "Bosh sahifa", "Home")}</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link href="/catalog" className="hover:text-[#8b304c] hover:underline">{siteText(language, "Каталог", "Katalog", "Listings")}</Link></li>
            {district && (
              <>
                <li aria-hidden="true">›</li>
                <li><Link href={`/rayony/${district.slug}`} className="hover:text-[#8b304c] hover:underline">{district.name} {siteText(language, "район", "tumani", "District")}</Link></li>
              </>
            )}
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="max-w-[20rem] truncate">{listingDisplayTitle(property)}</li>
          </ol>
        </nav>

        <div className="relative mt-6 rounded-2xl bg-[#28171e] p-8 pr-20 text-white">
          <FavoriteButton propertyId={property.id} />
          {property.complex && <p className="text-sm text-white/70">{property.complex}</p>}
          {property.location && <details className="my-3"><summary className="cursor-pointer text-[#781e38]">{siteText(language,"Показать на карте","Xaritada ko‘rsatish","Show on map")}</summary><PropertyMap point={property.location}/></details>}
          {property.cadastralVerified && <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-900" title={siteText(language, "Модератор сверил номер и адрес с источником. Это не гарантия юридической чистоты.", "Obyekt kadastr reyestri bilan solishtirilgan", "Number and address manually checked by a moderator")}>
              {siteText(language, "КАДАСТР СВЕРЕН", "TEKSHIRILDI", "VERIFIED")}
            </span>}
          {property.urgency && (
            <span className={"mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold " + getUrgencyOption(property.urgency).badgeClasses}>
              Срочность: {getUrgencyOption(property.urgency).label}
            </span>
          )}
          <h1 className="mt-3 break-words text-3xl font-bold md:text-4xl">{listingDisplayTitle(property)}</h1>
          {getNewYearCampaign().offerIds.includes(property.id) && (
            <div className="mt-3"><NewYearRibbon language={language} /></div>
          )}
          {property.landmark && <p className="mt-4 break-words text-white/75">{cleanListingLandmark(property.landmark)}</p>}
          <p className="mt-6 text-3xl font-bold">
            {property.price.toLocaleString("ru-RU")} {currencyLabel}
          </p>
          {pricePerSotka(property) && (
            <p className="mt-1 text-lg text-white/80">📐 {siteText(language, "Цена за сотку", "1 sotix narxi", "Price per 100 m² of land")}: {pricePerSotka(property)}</p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ShareListing path={`/property/${property.id}`} title={listingDisplayTitle(property)} />
        </div>
        <div className="mt-3"><ListingOutbox id={property.id} /></div>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <ListingVotes key={property.id} listing={property.id} photos={property.photos} title={property.title} />
          <div>
            <h2 className="text-2xl font-bold">{siteText(language, "Характеристики объекта", "Obyekt xususiyatlari", "Property details")}</h2>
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
                {siteText(language, "Телефон продавца не указан", "Sotuvchi telefon raqamini ko‘rsatmagan", "Seller phone number is unavailable")}
              </p>
            )}
            <a href={telegramChannel} target="_blank" rel="noopener noreferrer"
              className="mt-3 block rounded-xl border border-[#1f7fb8] px-6 py-3 text-center font-semibold text-[#17679a] hover:bg-[#eef7fc]">
              📢 {siteText(language, "Новые объекты — в нашем Telegram-канале. Подписаться", "Yangi obyektlar Telegram kanalimizda. Obuna bo‘lish", "New listings are on our Telegram channel. Subscribe")}
            </a>
            {property.dealType === "sale" && property.price > 0 && ["USD", "UZS"].includes(property.currency.toUpperCase()) && (
              <div className="mt-4 rounded-xl bg-[#faf3f6] p-4 text-sm">
                <p className="font-semibold text-[#781e38]">{siteText(language,"Пример платежа","To‘lov misoli","Example payment")} ≈ {Math.round(monthlyPayment(property.price * 0.7,20,240)!).toLocaleString("ru-RU")} {currencyCode} / {siteText(language,"мес.","oy","month")}</p>
                <p>{siteText(language,"Взнос 30%, ставка 20%, 20 лет. Без расходов. Одобрение не гарантировано.","30% badal, 20% stavka, 20 yil. Xarajatlarsiz. Tasdiqlash kafolatlanmaydi.","30% down, 20% rate, 20 years. Fees excluded. Approval is not guaranteed.")}</p>
                <Link href={`/mortgage?price=${property.price}&currency=${property.currency.toUpperCase()}`}
                className="mt-3 block rounded-xl border border-[#781e38] px-6 py-3 text-center font-semibold text-[#781e38] hover:bg-[#f8edf0]">
                {siteText(language, "Рассчитать ипотеку", "Ipoteka hisob-kitobi", "Calculate mortgage")}
              </Link>
                <Link className="my-2 block rounded-xl bg-[#781e38] p-3 text-center font-semibold text-white" href={`/mortgage?price=${property.price}&currency=${currencyCode}${currencyCode==="UZS"?"#compare":""}`}>
                  {siteText(language,"Сравнить банки","Banklarni solishtirish","Compare banks")}
                </Link>
                <a className="block py-2 text-center underline" href="tel:+998887519999">{siteText(language,"Получить консультацию A.G.A ESTATE","A.G.A ESTATE maslahati","Consult A.G.A ESTATE")}</a>
              </div>
            )}
            {property.dealType === "sale" && (property.propertyType === "apartment" || property.propertyType === "newbuild") && (
              <Link href={`/guides/checklist-osmotra-kvartiry?listing=${encodeURIComponent(property.id)}`}
                className="mt-3 block rounded-xl bg-[#faf2f5] px-4 py-3 text-center font-semibold text-[#781e38] hover:underline">
                {siteText(language, "Что проверить перед покупкой", "Xariddan oldin nimani tekshirish kerak (RU)", "Pre-purchase checklist (RU)")}
              </Link>
            )}
          </div>
        </div>

        {property.description && (
          <section className="mt-12">
            <h2 className="text-2xl font-bold">{siteText(language, "Описание объекта", "Obyekt tavsifi", "Property description")}</h2>
            <p className="mt-4 max-w-3xl whitespace-pre-line leading-7 text-gray-600">
              {property.description}
            </p>
          </section>
        )}
      </section>

      <footer className="mt-16 bg-[#28171e] px-6 py-8 text-center text-white">
        <p className="font-bold tracking-widest">A.G.A. ESTATE</p>
        <p className="mt-2 text-sm text-white/70">{siteText(language, "Ваш надёжный партнёр в недвижимости Ташкента.", "Toshkent ko‘chmas mulk bozorida ishonchli hamkoringiz.", "Your trusted real estate partner in Tashkent.")}</p>
        <p className="mt-3 text-sm">© 2026 A.G.A. Estate</p>
      </footer>
    </main>
  );
}


