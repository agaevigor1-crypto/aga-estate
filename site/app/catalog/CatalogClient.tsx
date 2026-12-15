"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CatalogBanners from "./CatalogBanners";
import FavoriteButton from "../account/FavoriteButton";
import { socialLinks, telegramChannel } from "../lib/social-links";
import type { PropertyNews } from "../lib/property-news";
import SiteHeader from "../components/SiteHeader";
import { useMemo } from "react";
import type { PublicCategory, PublicProperty } from "../lib/public-properties";
import { getUrgencyOption } from "../lib/urgency";
import { listingAgeStyles } from "../lib/listing-age";
import { categoryLabels } from "../lib/public-properties";
import { cleanListingLandmark, listingDisplayTitle } from "../lib/listing-display";
import { filterKeys, matchesFilters, numberFilters, readFilters, savedSearch } from "./filters";
import PropertyAlertButton from "../components/PropertyAlertButton";

const categories: { id: "all" | PublicCategory; label: string }[] = [
  { id: "all", label: "Все объекты" },
  { id: "sale", label: "Продажа" },
  { id: "rent", label: "Аренда" },
  { id: "newbuild", label: "Новостройки" },
  { id: "houses", label: "Дома" },
  { id: "commercial", label: "Коммерческие помещения" },
];

const districts = [
  "Алмазарский",
  "Бектемирский",
  "Мирабадский",
  "Мирзо-Улугбекский",
  "Сергелийский",
  "Учтепинский",
  "Чиланзарский",
  "Шайхантахурский",
  "Юнусабадский",
  "Яккасарайский",
  "Яшнабадский",
  "Янгихаётский",
];

const fieldClass =
  "w-full rounded-lg border border-[#e5d9de] bg-white p-3 text-sm outline-none focus:border-[#781e38]";

export default function CatalogClientPage({
  properties,
  latestNews,
}: {
  properties: PublicProperty[];
  latestNews: PropertyNews[];
}) {
  const searchParams = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const { category, district, rooms, renovation } = filters;

  function updateSearch(key?: string, value?: string) {
    const params = new URLSearchParams(window.location.search);
    if (!key) filterKeys.forEach((filter) => params.delete(filter));
    else if (value) params.set(key, value);
    else params.delete(key);
    const query = params.toString();
    const nextUrl = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", nextUrl);
  }

  const availableDistricts = useMemo(() => {
    const fromData = properties.map((property) => property.district).filter(Boolean);
    return Array.from(new Set([...districts, ...fromData])).sort((a, b) =>
      a.localeCompare(b, "ru"),
    );
  }, [properties]);

  const filteredProperties = useMemo(() => properties.filter((property) => matchesFilters(property, filters)), [properties, filters]);
  const invertedRange = [filters.price, filters.area, filters.floor, filters.totalFloors]
    .some(({ min, max }) => min !== undefined && max !== undefined && min > max);
  const subscription = savedSearch(searchParams);

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />

      <section className="bg-[#28171e] px-6 py-14 text-white">
        <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[1fr_minmax(18rem,23rem)]">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
            <h1 className="text-4xl font-semibold md:text-5xl">Каталог недвижимости в Ташкенте</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#dfcbd1]">
              Продажа, аренда, новостройки и частные дома. Актуальные предложения A.G.A. Estate.
            </p>
            <nav aria-label="Контакты и социальные сети" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href="/#contacts" className="font-semibold underline underline-offset-4">Контакты</Link>
              {socialLinks.map(({ label, href }) => (
                <a key={label} href={href} className="text-[#e0b3bf] underline underline-offset-4 hover:text-white">{label}</a>
              ))}
            </nav>
          </div>

          <aside aria-labelledby="catalog-news-heading" className="rounded-2xl border border-white/15 bg-white/5 p-5">
            <h2 id="catalog-news-heading" className="text-lg font-semibold">Новости недвижимости</h2>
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
              <Link href="/news" className="underline underline-offset-4">Все новости</Link>
              <a href={telegramChannel} className="underline underline-offset-4">Канал в Telegram</a>
            </div>
          </aside>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-6 py-10">
        <CatalogBanners />
        <div className="mb-8 flex flex-wrap gap-3">
          {categories.map((item) => (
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
              {item.label}
            </button>
          ))}
        </div>

        <div className="mb-10 rounded-2xl border border-[#eadde1] bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Фильтры поиска</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-[#781e38]">
              <Link href="/mortgage" className="underline underline-offset-4">Калькулятор ипотеки</Link>
              <button type="button" onClick={() => updateSearch()} className="rounded-lg border border-[#eadde1] px-3 py-2">Сбросить фильтры</button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Район</span>
              <select value={district} onChange={(event) => updateSearch("district", event.target.value)} className={fieldClass}>
                <option value="">Все районы</option>
                {availableDistricts.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Комнаты</span>
              <select value={rooms} onChange={(event) => updateSearch("rooms", event.target.value)} className={fieldClass}>
                <option value="">Любое количество</option>
                <option value="1">1 комната</option>
                <option value="2">2 комнаты</option>
                <option value="3">3 комнаты</option>
                <option value="4">4 комнаты</option>
                <option value="5">5 и более</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Ремонт</span>
              <select value={renovation} onChange={(event) => updateSearch("renovation", event.target.value)} className={fieldClass}>
                <option value="">Любое состояние</option>
                <option value="yes">С ремонтом</option>
                <option value="no">Без ремонта / требует ремонта</option>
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
          {invertedRange && <p role="alert" className="mt-4 text-sm text-red-800">Значение «от» должно быть меньше или равно значению «до».</p>}
          {subscription.query && !invertedRange && <div className="mt-4">
            <PropertyAlertButton key={subscription.query} query={subscription.query} criteria={subscription.criteria} />
          </div>}
        </div>

        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Объекты недвижимости</h2>
          <span aria-live="polite" className="text-sm text-[#806b74]">Найдено: {filteredProperties.length}</span>
        </div>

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
                      <div className="flex h-full w-full items-center justify-center bg-[#f1e7ea] text-sm text-[#806b74]">Фотографии пока не добавлены</div>
                    )}
                    {property.urgency === "urgent" && (
                      <span className="absolute left-4 top-4 z-10 rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow">
                        Срочно
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="mb-3 border-b border-[#eadde1] pb-3">
                      <p className="text-xl font-bold text-[#28171e]">
                        {property.price.toLocaleString("ru-RU")} {property.currency === "USD" ? "у.е." : property.currency}
                      </p>
                      <h3 className="mt-1 line-clamp-2 break-words text-base font-semibold">{listingDisplayTitle(property)}</h3>
                      <p className="mt-1 text-xs text-[#806b74]">
                        {[
                          property.rooms > 0 ? property.rooms + " комн." : "",
                          property.area > 0 ? property.area + " м²" : "",
                          property.floor > 0 ? property.floor + "/" + (property.totalFloors || "—") + " этаж" : "",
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
                    <span className="mt-3 inline-block text-sm font-semibold text-[#8b304c]">Подробнее об объекте →</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white p-10 text-center text-[#806b74]">
            Опубликованных объектов по выбранным параметрам пока нет.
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
