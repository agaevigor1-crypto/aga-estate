"use client";

import PropertyAlertButton from "../components/PropertyAlertButton";
import {savedSearch} from "./filters";
import ListingSearchField from "../components/ListingSearchField";
import { LocationFields } from "../components/LocationFields";
import { locationText, resolveLocation } from "../lib/location";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import NewBuildDevelopers from "./NewBuildDevelopers";
import PricePerMeter from "./PricePerMeter";
import CatalogBanners from "./CatalogBanners";
import FavoriteButton from "../account/FavoriteButton";
import SaveSearchButton from "./SaveSearchButton";
import { socialLinks, telegramChannel } from "../lib/social-links";
import type { PropertyNews } from "../lib/property-news";
import { useMemo, useState } from "react";
import PropertyMap from "../components/PropertyMap";
import { isWithinBounds, type MapBounds } from "../lib/property-location";
import type { PublicCategory, PublicProperty } from "../lib/public-properties";
import { getUrgencyOption } from "../lib/urgency";
import { listingAgeStyles } from "../lib/listing-age";
import { categoryLabels } from "../lib/public-properties";
import { cleanListingLandmark, listingDisplayTitle } from "../lib/listing-display";
import { filterKeys, matchesFilters, numberFilters, readFilters } from "./filters";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { NewYearRibbon } from "../components/NewYear2027";
import { NewYearHeroDecor } from "../components/NewYearDecor";
import { pricePerSotka } from "../lib/sotka";

const categories: { id: "all" | PublicCategory; label: string }[] = [
  { id: "all", label: "Все объекты" },
  { id: "sale", label: "Продажа" },
  { id: "rent", label: "Аренда" },
  { id: "newbuild", label: "Новостройки" },
  { id: "houses", label: "Дома" },
  { id: "commercial", label: "Коммерческие помещения" },
];

const fieldClass =
  "w-full rounded-lg border border-[#e5d9de] bg-white p-3 text-sm outline-none focus:border-[#781e38]";

export default function CatalogClientPage({
  properties,
  latestNews,
  newYearOfferIds,
}: {
  properties: PublicProperty[];
  latestNews: PropertyNews[];
  newYearOfferIds: string[];
}) {
  const { language } = useSiteLanguage();
  const searchParams = useSearchParams();
  const subscription=savedSearch(searchParams);
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const { category, rooms, renovation } = filters;
  const hasNewYearOffers = properties.some(({ id }) => newYearOfferIds.includes(id));
  const newYearOnly = hasNewYearOffers && searchParams.get("newYear") === "1";
  const [mapOpen, setMapOpen] = useState(false);
  const [bounds, setBounds] = useState<MapBounds | null>(null);

  function updateSearch(key?: string, value?: string) {
    const params = new URLSearchParams(window.location.search);
    if (!key) {
      filterKeys.forEach((filter) => params.delete(filter));
      params.delete("newYear");
    }
    else if (value) params.set(key, value);
    else params.delete(key);
    navigate(params);
  }

  function navigate(params: URLSearchParams) {
    params.delete("page");
    const query = params.toString();
    const nextUrl = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", nextUrl);
  }

  const legacyDistricts = useMemo(() => Array.from(new Set(properties
    .map(p => p.district).filter(name => name && !resolveLocation(name)))), [properties]);

  const matches = useMemo(() => properties.filter((property) =>
    matchesFilters(property, filters) && (!newYearOnly || newYearOfferIds.includes(property.id)),
  ), [properties, filters, newYearOfferIds, newYearOnly]);
  const pins = useMemo(() => matches.flatMap(({ id, title, location }) => location ? [{ id, title, location }] : []), [matches]);
  const filteredProperties = mapOpen && pins.length > 0
    ? matches.filter(({ location }) => location && (!bounds || isWithinBounds(location, bounds)))
    : matches;
  const invertedRange = [filters.price, filters.area, filters.floor, filters.totalFloors]
    .some(({ min, max }) => min !== undefined && max !== undefined && min > max);

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">

      <section data-site-only className="aga-winter-hero bg-[#28171e] px-6 py-14 text-white">
        <NewYearHeroDecor />
        <div className="relative z-[2] mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[1fr_minmax(18rem,23rem)]">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
            <h1 className="text-4xl font-semibold md:text-5xl">{siteText(language, "Каталог недвижимости в Ташкенте", "Toshkent ko‘chmas mulk katalogi", "Tashkent property listings")}</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#dfcbd1]">
              {siteText(language, "Продажа, аренда, новостройки и частные дома. Актуальные предложения A.G.A. Estate.", "Sotuv, ijara, yangi qurilishlar va hovlilar. A.G.A. Estate’ning dolzarb takliflari.", "For sale, rentals, new builds and houses. Current listings from A.G.A. Estate.")}
            </p>
            <nav aria-label={siteText(language, "Контакты и социальные сети", "Aloqa va ijtimoiy tarmoqlar", "Contacts and social networks")} className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href="/#contacts" className="font-semibold underline underline-offset-4">{siteText(language, "Контакты", "Aloqa", "Contacts")}</Link>
              {socialLinks.map(({ label, href }) => (
                <a key={label} href={href} className="text-[#e0b3bf] underline underline-offset-4 hover:text-white">{label}</a>
              ))}
            </nav>
          </div>

          <aside aria-labelledby="catalog-news-heading" className="rounded-2xl border border-white/15 bg-white/5 p-5">
            <h2 id="catalog-news-heading" className="text-lg font-semibold">{siteText(language, "Новости недвижимости", "Ko‘chmas mulk yangiliklari", "Real estate news")}</h2>
            {latestNews.length > 0 && (
              <ul className="mt-2 divide-y divide-white/15">
                {latestNews.map(({ id, title }) => (
                  <li key={id}>
                    <Link href={`/news#${id}`} className="block py-2 text-sm leading-snug text-[#dfcbd1] hover:text-white hover:underline">{title}</Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
              <Link href="/news" className="underline underline-offset-4">{siteText(language, "Все новости", "Barcha yangiliklar", "All news")}</Link>
              <a href={telegramChannel} className="underline underline-offset-4">{siteText(language, "Канал в Telegram", "Telegram kanali", "Telegram channel")}</a>
            </div>
          </aside>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-6 py-10">
        <CatalogBanners />
        <div className="mb-8 flex flex-wrap gap-3">
          {categories.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => updateSearch("category", item.id === "all" ? "" : item.id)}
              className={`rounded-full border px-5 py-3 text-sm transition ${
                category === item.id
                  ? "border-[#781e38] bg-[#781e38] text-white"
                  : "border-[#e4d4da] bg-white text-[#4b3540] hover:border-[#781e38]"
              }`}
            >
              {siteText(language, item.label, ["Barcha obyektlar", "Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"][index], ["All properties", "For sale", "Rent", "New builds", "Houses", "Commercial properties"][index])}
            </button>
          ))}
        </div>

        {category === "newbuild" && <NewBuildDevelopers language={language} />}
        {["all", "sale", "newbuild"].includes(category) && <PricePerMeter language={language} properties={properties} />}

        <div className="mb-10 rounded-2xl border border-[#eadde1] bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">{siteText(language, "Фильтры поиска", "Qidiruv filtrlari", "Search filters")}</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-[#781e38]">
              <Link href="/mortgage" className="underline underline-offset-4">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</Link>
              <SaveSearchButton />
              {subscription.query && !invertedRange && !filters.region && !filters.city && !filters.q && !newYearOnly && !mapOpen && <PropertyAlertButton key={subscription.query} query={subscription.query} criteria={subscription.criteria}/>}
              <button type="button" aria-expanded={mapOpen} onClick={() => { setBounds(null); setMapOpen(!mapOpen); }} className={mapOpen ? "rounded-lg bg-[#781e38] px-3 py-2 font-semibold text-white" : "rounded-lg border border-[#eadde1] px-3 py-2 font-semibold"}>{siteText(language, "Карта", "Xarita", "Map")}</button>
              <button type="button" onClick={() => { setMapOpen(false); setBounds(null); updateSearch(); }} className="rounded-lg border border-[#eadde1] px-3 py-2">{siteText(language, "Сбросить фильтры", "Filtrlarni tozalash", "Reset filters")}</button>
            </div>
          </div>
          <div className="mb-5">
            <ListingSearchField value={filters.q} onChange={value => updateSearch("q", value)} suggestions={properties} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <LocationFields legacyDistricts={legacyDistricts} className={fieldClass} value={filters} change={next => {
              const params = new URLSearchParams(window.location.search);
              for (const key of ["region","city","district"] as const) {
                if (next[key]) params.set(key,next[key]);
                else params.delete(key);
              }
              navigate(params);
            }} />
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">{siteText(language, "Комнаты", "Xonalar", "Bedrooms")}</span>
              <select value={rooms} onChange={(event) => updateSearch("rooms", event.target.value)} className={fieldClass}>
                <option value="">{siteText(language, "Любое количество", "Istalgan son", "Any number")}</option>
                <option value="1">1 {siteText(language, "комната", "xona", "room")}</option>
                <option value="2">2 {siteText(language, "комнаты", "xona", "rooms")}</option>
                <option value="3">3 {siteText(language, "комнаты", "xona", "rooms")}</option>
                <option value="4">4 {siteText(language, "комнаты", "xona", "rooms")}</option>
                <option value="5">{siteText(language, "5 и более", "5 va undan ko‘p", "5 or more")}</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">{siteText(language, "Ремонт", "Ta’mir", "Renovation")}</span>
              <select value={renovation} onChange={(event) => updateSearch("renovation", event.target.value)} className={fieldClass}>
                <option value="">{siteText(language, "Любое состояние", "Istalgan holat", "Any condition")}</option>
                <option value="yes">{siteText(language, "С ремонтом", "Ta’mirlangan", "Renovated")}</option>
                <option value="no">{siteText(language, "Без ремонта / требует ремонта", "Ta’mirsiz / ta’mir talab qiladi", "Unrenovated / needs work")}</option>
              </select>
            </label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {numberFilters.map(([key, label]) => (
              <label className="text-sm" key={key}>
                <span className="mb-2 block text-[#765d67]">{label}</span>
                <input type="number" min="0" step={key.endsWith("Area") ? "any" : "1"} value={searchParams.get(key) ?? ""}
                  onChange={(event) => updateSearch(key, event.target.value)} className={fieldClass} />
              </label>
            ))}
          </div>
          {invertedRange && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Значение «от» должно быть меньше или равно значению «до».", "‘Dan’ qiymati ‘gacha’ qiymatidan kichik yoki teng bo‘lishi kerak.", "The minimum value must not exceed the maximum.")}</p>}
        </div>

        <div id="listings" className="mb-5 flex scroll-mt-24 items-center justify-between">
          <h2 className="text-2xl font-semibold">{siteText(language, "Объекты недвижимости", "Ko‘chmas mulk obyektlari", "Properties")}</h2>
          <span aria-live="polite" className="text-sm text-[#806b74]">{siteText(language, "Найдено:", "Topildi:", "Found:")} {filteredProperties.length}</span>
        </div>

        {hasNewYearOffers && (
          <label className="mb-4 flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-[#d7b683] bg-[#fff4df] px-3 py-2 text-sm font-semibold text-[#52172b]">
            <input
              type="checkbox"
              checked={newYearOnly}
              onChange={(event) => updateSearch("newYear", event.target.checked ? "1" : undefined)}
              className="accent-[#52172b]"
            />
            {siteText(language, "Новогодние предложения", "Yangi yil takliflari", "New Year offers")}
          </label>
        )}
        {mapOpen && <div className="mb-5 space-y-2">
          <p className="text-sm text-[#806b74]">{!pins.length ? siteText(language,"У этих объявлений пока нет точек. Список сохранён.","Bu e’lonlarda hali nuqtalar yo‘q. Ro‘yxat saqlandi.","No map pins yet. Showing the full filtered list.") : siteText(language, "Перемещайте карту для поиска. Показаны объявления с точкой в видимой области.", "Qidirish uchun xaritani siljiting. Ko‘rinadigan hududdagi nuqtali e’lonlar ko‘rsatiladi.", "Move the map to search. Listings with pins in the visible area are shown.")}</p>
          <PropertyMap pins={pins} onBoundsChange={setBounds} />
        </div>}
        {filteredProperties.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProperties.map((property) => (
              <article key={property.id} className="relative overflow-hidden rounded-2xl border border-[#eadde1] bg-white shadow-sm">
                <FavoriteButton propertyId={property.id} />
                <Link href={`/property/${property.id}`} className="block">
                  <div className="relative aspect-[5/4] bg-[#f3eaed]">
                    {property.photos[0] ? (
                      <img src={property.photos[0]} alt={property.title} className="h-full w-full object-contain" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#f1e7ea] text-sm text-[#806b74]">{siteText(language, "Фотографии пока не добавлены", "Hozircha suratlar yo‘q", "No photos yet")}</div>
                    )}
                    {property.urgency === "urgent" && (
                      <span className="absolute left-4 top-4 z-10 rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow">
                        {siteText(language, "Срочно", "Shoshilinch", "Urgent")}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    {newYearOfferIds.includes(property.id) && <NewYearRibbon language={language} />}
                    <div className="mb-3 border-b border-[#eadde1] pb-3">
                      <p className="text-xl font-bold text-[#28171e]">
                        {property.price.toLocaleString("ru-RU")} {property.currency === "USD" ? "у.е." : property.currency}
                        {pricePerSotka(property) && <span className="block text-sm font-normal">📐 за сотку: {pricePerSotka(property)}</span>}
                      </p>
                      <h3 className="mt-1 line-clamp-2 break-words text-base font-semibold">{listingDisplayTitle(property)}</h3>
                      <p className="text-sm">{locationText(property.district,language)}</p>
                      <p className="mt-1 text-xs text-[#806b74]">
                        {[
                          property.rooms > 0 ? property.rooms + " " + siteText(language, "комн.", "xona", "rooms") : "",
                          property.area > 0 ? property.area + " м²" : "",
                          property.floor > 0 ? property.floor + "/" + (property.totalFloors || "—") + " " + siteText(language, "этаж", "qavat", "floor") : "",
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs uppercase tracking-wider text-[#a34d68]">
                      {(property.propertyType === "apartment"
                        ? categoryLabels[property.category]
                        : (property.dealType === "rent" ? "Аренда" : "Продажа") + " · " + categoryLabels[property.category]) +
                        (property.complex ? " · " + property.complex : "")}
                    </p>
                    {property.cadastralVerified && <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900" title={siteText(language, "Модератор сверил номер и адрес с источником. Это не гарантия юридической чистоты.", "Obyekt kadastr reyestri bilan solishtirilgan", "Number and address manually checked by a moderator")}>{siteText(language, "КАДАСТР СВЕРЕН", "TEKSHIRILDI", "VERIFIED")}</span>}
                    {property.urgency && property.urgency !== "urgent" && (
                      <span className={"inline-block rounded-full px-2.5 py-1 text-xs font-semibold " + getUrgencyOption(property.urgency).badgeClasses}>
                        Срочность: {getUrgencyOption(property.urgency).label}
                      </span>
                    )}
                    </div>
                    {property.createdDateLabel && property.ageBand && (
                      <p className={"mt-2 inline-block rounded px-2 py-1 text-[11px] font-medium " + listingAgeStyles[property.ageBand]}>
                        Создано: {property.createdDateLabel}
                      </p>
                    )}
                    {property.landmark && <p className="mt-2 break-words text-sm text-[#806b74]">{cleanListingLandmark(property.landmark)}</p>}
                    <span className="mt-3 inline-block text-sm font-semibold text-[#8b304c]">{siteText(language, "Подробнее об объекте", "Obyekt haqida batafsil", "View property details")}</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white p-10 text-center text-[#806b74]">
            {siteText(language, "Опубликованных объектов по выбранным параметрам пока нет.", "Tanlangan shartlar bo‘yicha e’lonlar topilmadi.", "No published properties match these filters yet.")}
          </div>
        )}
      </section>

      <footer className="bg-[#28171e] px-6 py-8 text-center text-sm text-[#dfcbd1]">
        <p className="font-semibold tracking-widest text-white">A.G.A. ESTATE</p>
        <p className="mt-2">Ваш надёжный партнёр в недвижимости Ташкента.</p>
        <p className="mt-4">© 2026 A.G.A. Estate · Tashkent, Uzbekistan</p>
      </footer>
    </main>
  );
}
