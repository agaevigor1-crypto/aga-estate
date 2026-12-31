"use client";

import ListingSearchField from "../components/ListingSearchField";
import { LocationFields } from "../components/LocationFields";
import { locationText } from "../lib/location";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import NewBuildDevelopers from "./NewBuildDevelopers";
import PricePerMeter from "./PricePerMeter";
import CatalogBanners from "./CatalogBanners";
import FavoriteButton from "../account/FavoriteButton";
import SaveSearchButton from "./SaveSearchButton";
import { socialLinks, telegramChannel } from "../lib/social-links";
import type { PropertyNews } from "../lib/property-news";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCards, useCatalog, useCatalogPins } from "./useCatalog";
import { catalogPageSize } from "../lib/catalog-query";
import type { CatalogOverview, CatalogPage } from "../lib/catalog-server";
import PropertyMap from "../components/PropertyMap";
import { isWithinBounds, type MapBounds } from "../lib/property-location";
import { getUrgencyOption } from "../lib/urgency";
import { listingAgeStyles } from "../lib/listing-age";
import { categoryLabels } from "../lib/public-properties";
import { cleanListingLandmark, listingDisplayTitle } from "../lib/listing-display";
import { catalogQuery, filterKeys, numberFilters, readFilters, toggleCategory, type DealOption, type TypeOption } from "./filters";
import { metroStations } from "../lib/metro";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { NewYearRibbon } from "../components/NewYear2027";
import { NewYearHeroDecor } from "../components/NewYearDecor";
import { pricePerSotka } from "../lib/sotka";

const noPins: never[] = [];

const deals: [DealOption, string, string, string][] = [
  ["sale", "Продажа", "Sotuv", "For sale"],
  ["rent", "Аренда", "Ijara", "Rent"],
];
const types: [TypeOption, string, string, string][] = [
  ["apartment", "Квартиры", "Kvartiralar", "Apartments"],
  ["newbuild", "Новостройки", "Yangi qurilishlar", "New builds"],
  ["houses", "Дома и участки", "Hovlilar va yer uchastkalari", "Houses and land"],
  ["commercial", "Коммерческие помещения", "Tijorat binolari", "Commercial properties"],
];

const fieldClass =
  "w-full rounded-lg border border-[#e5d9de] bg-white p-3 text-sm outline-none focus:border-[#781e38]";

export default function CatalogClientPage({
  initial,
  overview,
  latestNews,
  newYearOfferIds,
}: {
  initial: { query: string; page: CatalogPage };
  overview: CatalogOverview;
  latestNews: PropertyNews[];
  newYearOfferIds: string[];
}) {
  const { language } = useSiteLanguage();
  const searchParams = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const { metro, rooms, renovation } = filters;
  const hasNewYearOffers = newYearOfferIds.length > 0;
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

  function categoryButton(label: string, pressed: boolean, onClick: () => void, mark = false) {
    return (
      <button key={label} type="button" aria-pressed={pressed} onClick={onClick}
        className={`rounded-full border px-4 py-2.5 text-sm transition sm:px-5 sm:py-3 ${pressed ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#e4d4da] bg-white text-[#4b3540] hover:border-[#781e38]"}`}>
        {mark && pressed && <span aria-hidden="true">✓ </span>}{label}
      </button>
    );
  }

  function toggle(item: DealOption | TypeOption) {
    updateSearch("category", toggleCategory(new URLSearchParams(window.location.search).get("category"), item));
  }

  function navigate(params: URLSearchParams) {
    params.delete("page");
    const query = params.toString();
    const nextUrl = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", nextUrl);
  }

  const query = useMemo(() => catalogQuery(searchParams), [searchParams]);
  const catalog = useCatalog(query, initial);
  const pins = useCatalogPins(query, mapOpen);
  // При открытой карте с точками список показывает только видимую область.
  const mapIds = useMemo(() => mapOpen && pins?.length
    ? pins.filter(({ location }) => !bounds || isWithinBounds(location, bounds)).map(({ id }) => id) : null, [mapOpen, pins, bounds]);
  const [mapLimit, setMapLimit] = useState(catalogPageSize);
  const mapCards = useCards(useMemo(() => mapIds?.slice(0, mapLimit) ?? [], [mapIds, mapLimit]));
  const changeBounds = useCallback((next: MapBounds) => { setMapLimit(catalogPageSize); setBounds(next); }, []);

  const shown = mapIds ? mapCards.cards : catalog.page.items;
  const loading = mapIds ? mapCards.loading : catalog.loading;
  const failed = !mapIds && catalog.failed;
  const hasMore = mapIds ? mapIds.length > mapLimit : catalog.page.next !== null;
  const count = mapIds ? mapIds.length : catalog.page.count;
  const complete = catalog.page.exact || catalog.page.next === null;
  const countLabel = mapIds ? count : catalog.loading || failed || (!count && !complete) ? "…"
    : complete ? Math.max(count, catalog.page.items.length) : siteText(language, `более ${count}`, `${count} dan ortiq`, `more than ${count}`);
  const { loadMore } = catalog;
  const onMap = mapIds !== null;
  const showMore = useCallback(() => {
    if (onMap) setMapLimit(value => value + catalogPageSize);
    else loadMore();
  }, [onMap, loadMore]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hasMore || loading || failed || !sentinel.current) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) showMore(); }, { rootMargin: "600px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hasMore, loading, failed, showMore, shown.length]);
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
        <div className="mb-8 space-y-4">
          <div role="group" aria-label={siteText(language, "Сделка", "Bitim", "Deal")} className="flex flex-wrap gap-2 sm:gap-3">
            {categoryButton(siteText(language, "Все объекты", "Barcha obyektlar", "All properties"), !filters.deal && !filters.types.length, () => updateSearch("category", ""))}
            {deals.map(([id, ...label]) => categoryButton(siteText(language, ...label), filters.deal === id, () => toggle(id)))}
          </div>
          <div role="group" aria-labelledby="catalog-types">
            <p id="catalog-types" className="mb-2 text-sm text-[#765d67]">{siteText(language, "Что ищете? Можно выбрать несколько", "Nima qidiryapsiz? Bir nechtasini tanlash mumkin", "What are you looking for? Choose one or more")}</p>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {types.map(([id, ...label]) => categoryButton(siteText(language, ...label), filters.types.includes(id), () => toggle(id), true))}
            </div>
          </div>
        </div>

        {filters.types.length === 1 && filters.types[0] === "newbuild" && <NewBuildDevelopers language={language} />}
        {filters.deal !== "rent" && (!filters.types.length || filters.types.some(type => type === "apartment" || type === "newbuild")) && <PricePerMeter language={language} prices={overview.prices} />}

        <div className="mb-10 rounded-2xl border border-[#eadde1] bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">{siteText(language, "Фильтры поиска", "Qidiruv filtrlari", "Search filters")}</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-[#781e38]">
              <Link href="/mortgage" className="underline underline-offset-4">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</Link>
              <SaveSearchButton />
              <button type="button" aria-expanded={mapOpen} onClick={() => { setBounds(null); setMapOpen(!mapOpen); }} className={mapOpen ? "rounded-lg bg-[#781e38] px-3 py-2 font-semibold text-white" : "rounded-lg border border-[#eadde1] px-3 py-2 font-semibold"}>{siteText(language, "Карта", "Xarita", "Map")}</button>
              <button type="button" onClick={() => { setMapOpen(false); setBounds(null); updateSearch(); }} className="rounded-lg border border-[#eadde1] px-3 py-2">{siteText(language, "Сбросить фильтры", "Filtrlarni tozalash", "Reset filters")}</button>
            </div>
          </div>
          <div className="mb-5">
            <ListingSearchField value={filters.q} onChange={value => updateSearch("q", value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <LocationFields legacyDistricts={overview.legacyDistricts} className={fieldClass} value={filters} change={next => {
              const params = new URLSearchParams(window.location.search);
              for (const key of ["region","city","district"] as const) {
                if (next[key]) params.set(key,next[key]);
                else params.delete(key);
              }
              navigate(params);
            }} />
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">{siteText(language, "Метро", "Metro", "Metro")}</span>
              <select value={metro} onChange={(event) => updateSearch("metro", event.target.value)} className={fieldClass}>
                <option value="">{siteText(language, "Не важно", "Farqi yo‘q", "Doesn’t matter")}</option>
                <option value="any">{siteText(language, "Любая станция рядом", "Istalgan bekat yaqinida", "Near any station")}</option>
                {metroStations.map(([id, ru, latin]) => <option key={id} value={id}>{language === "RU" ? ru : latin}</option>)}
              </select>
            </label>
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
          <span aria-live="polite" className="text-sm text-[#806b74]">{siteText(language, "Найдено:", "Topildi:", "Found:")} {countLabel}</span>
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
          <p className="text-sm text-[#806b74]">{!pins ? siteText(language, "Загружаем точки…", "Nuqtalar yuklanmoqda…", "Loading pins…") : !pins.length ? siteText(language,"У этих объявлений пока нет точек. Список сохранён.","Bu e’lonlarda hali nuqtalar yo‘q. Ro‘yxat saqlandi.","No map pins yet. Showing the full filtered list.") : siteText(language, "Перемещайте карту для поиска. Показаны объявления с точкой в видимой области.", "Qidirish uchun xaritani siljiting. Ko‘rinadigan hududdagi nuqtali e’lonlar ko‘rsatiladi.", "Move the map to search. Listings with pins in the visible area are shown.")}</p>
          <PropertyMap pins={pins ?? noPins} onBoundsChange={changeBounds} />
        </div>}
        {shown.length > 0 ? (
          <div aria-busy={loading} className={"grid gap-6 sm:grid-cols-2 lg:grid-cols-3" + (loading ? " opacity-60" : "")}>
            {shown.map((property) => (
              <article key={property.id} className="relative overflow-hidden rounded-2xl border border-[#eadde1] bg-white shadow-sm">
                <FavoriteButton propertyId={property.id} />
                <Link href={`/property/${property.id}`} className="block">
                  <div className="relative aspect-[5/4] bg-[#f3eaed]">
                    {property.photos[0] ? (
                      <img src={property.photos[0]} alt={property.title} className="h-full w-full object-contain" loading="lazy" decoding="async" />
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
            {loading || (hasMore && !failed) ? siteText(language, "Загружаем объявления…", "E’lonlar yuklanmoqda…", "Loading listings…") : failed ? null : siteText(language, "Опубликованных объектов по выбранным параметрам пока нет.", "Tanlangan shartlar bo‘yicha e’lonlar topilmadi.", "No published properties match these filters yet.")}
          </div>
        )}
        <div ref={sentinel} className="mt-6 text-center">
          {failed ? <p role="alert" className="text-sm text-[#806b74]">
            {siteText(language, "Не удалось загрузить объявления.", "E’lonlarni yuklab bo‘lmadi.", "Could not load listings.")}{" "}
            <button type="button" onClick={catalog.retry} className="font-semibold text-[#8b304c] underline">{siteText(language, "Повторить", "Qayta urinish", "Try again")}</button>
          </p> : hasMore && shown.length > 0 && <button type="button" disabled={loading || catalog.loadingMore} onClick={showMore} className="rounded-full border border-[#781e38] bg-white px-6 py-3 text-sm font-semibold text-[#781e38] disabled:opacity-60">
            {catalog.loadingMore ? siteText(language, "Загружаем…", "Yuklanmoqda…", "Loading…") : siteText(language, "Показать ещё", "Yana ko‘rsatish", "Show more")}
          </button>}
        </div>
      </section>

      <footer className="bg-[#28171e] px-6 py-8 text-center text-sm text-[#dfcbd1]">
        <p className="font-semibold tracking-widest text-white">A.G.A. ESTATE</p>
        <p className="mt-2">Ваш надёжный партнёр в недвижимости Ташкента.</p>
        <p className="mt-4">© 2026 A.G.A. Estate · Tashkent, Uzbekistan</p>
      </footer>
    </main>
  );
}
