"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicCategory, PublicProperty } from "../lib/public-properties";
import { getUrgencyOption } from "../lib/urgency";
import { listingAgeStyles } from "../lib/listing-age";
import { categoryLabels } from "../lib/public-properties";

const categories: { id: "all" | PublicCategory; label: string }[] = [
  { id: "all", label: "Все объекты" },
  { id: "sale", label: "Продажа" },
  { id: "rent", label: "Аренда" },
  { id: "newbuild", label: "Новостройки" },
  { id: "houses", label: "Дома" },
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
  initialCategory = "all",
  initialDistrict = "",
}: {
  properties: PublicProperty[];
  initialCategory?: string;
  initialDistrict?: string;
}) {
  const validCategory = categories.some((item) => item.id === initialCategory)
    ? initialCategory
    : "all";
  const [category, setCategory] = useState(validCategory);
  const [district, setDistrict] = useState(initialDistrict);
  const [rooms, setRooms] = useState("Любое количество");
  const [maxPrice, setMaxPrice] = useState("");
  const [minArea, setMinArea] = useState("");
  const [maxFloor, setMaxFloor] = useState("");

  function updateDistrict(value: string) {
    setDistrict(value);
    const params = new URLSearchParams(window.location.search);
    if (value) params.set("district", value);
    else params.delete("district");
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

  const filteredProperties = useMemo(
    () =>
      properties.filter((property) => {
        return (
          (category === "all" || property.category === category) &&
          (!district || property.district === district) &&
          (rooms === "Любое количество" || property.rooms === Number(rooms)) &&
          (maxPrice === "" || property.price <= Number(maxPrice)) &&
          (minArea === "" || property.area >= Number(minArea)) &&
          (maxFloor === "" || (property.floor > 0 && property.floor <= Number(maxFloor)))
        );
      }),
    [properties, category, district, rooms, maxPrice, minArea, maxFloor],
  );

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <header className="border-b border-[#eadde1] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="flex items-center gap-2 text-2xl font-bold tracking-[0.18em] text-[#781e38]">
            <span>A.G.A.<span className="block text-[9px] tracking-[0.55em]">ESTATE</span></span>
            <span className="border-l border-[#eadde1] pl-2 text-xs font-semibold tracking-normal text-[#d3222a]">/ Этажи</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-5 text-sm">
            <Link href="/" className="hover:text-[#a34d68]">Главная</Link>
            <Link href="/catalog" className="font-semibold text-[#781e38]">Каталог</Link>
            <a href="tel:+998887519999" className="rounded-full bg-[#781e38] px-5 py-3 text-white">+998 88 751 99 99</a>
          </nav>
        </div>
      </header>

      <section className="bg-[#28171e] px-6 py-14 text-white">
        <div className="mx-auto max-w-6xl">
          <p className="mb-3 text-xs uppercase tracking-[0.3em] text-[#d99aaa]">A.G.A. Estate · Tashkent</p>
          <h1 className="text-4xl font-semibold md:text-5xl">Каталог недвижимости в Ташкенте</h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-[#dfcbd1]">
            Продажа, аренда, новостройки и частные дома. Актуальные предложения A.G.A. Estate.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap gap-3">
          {categories.map((item) => (
            <button
              key={item.id}
              onClick={() => setCategory(item.id)}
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
          <h2 className="mb-5 text-xl font-semibold">Фильтры поиска</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Район</span>
              <select value={district} onChange={(event) => updateDistrict(event.target.value)} className={fieldClass}>
                <option value="">Все районы</option>
                {availableDistricts.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Комнаты</span>
              <select value={rooms} onChange={(event) => setRooms(event.target.value)} className={fieldClass}>
                <option>Любое количество</option>
                <option value="1">1 комната</option>
                <option value="2">2 комнаты</option>
                <option value="3">3 комнаты</option>
                <option value="4">4 комнаты</option>
                <option value="5">5 и более</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Максимальная цена (USD)</span>
              <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Например, 100000" className={fieldClass} />
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Площадь от (м²)</span>
              <input type="number" min="0" value={minArea} onChange={(event) => setMinArea(event.target.value)} placeholder="Например, 45" className={fieldClass} />
            </label>
            <label className="text-sm">
              <span className="mb-2 block text-[#765d67]">Этаж не выше</span>
              <input type="number" min="0" value={maxFloor} onChange={(event) => setMaxFloor(event.target.value)} placeholder="Например, 5" className={fieldClass} />
            </label>
          </div>
        </div>

        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Объекты недвижимости</h2>
          <span className="text-sm text-[#806b74]">Найдено: {filteredProperties.length}</span>
        </div>

        {filteredProperties.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProperties.map((property) => (
              <article key={property.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white shadow-sm">
                <Link href={`/property/${property.id}`} className="block">
                  <div className="relative h-72">
                    {property.photos[0] ? (
                      <img src={property.photos[0]} alt={property.title} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#f1e7ea] text-sm text-[#806b74]">Фотографии пока не добавлены</div>
                    )}
                    {property.urgency === "urgent" && (
                      <span className="absolute left-4 top-4 z-10 rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow">
                        Срочно
                      </span>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute inset-x-4 bottom-4 text-white">
                      <p className="text-xl font-bold drop-shadow">
                        {property.price.toLocaleString("ru-RU")} {property.currency === "USD" ? "у.е." : property.currency}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-base font-semibold drop-shadow">{property.title}</h3>
                      <p className="mt-1 text-xs text-white/90">
                        {[
                          property.rooms > 0 ? property.rooms + " комн." : "",
                          property.area > 0 ? property.area + " м²" : "",
                          property.floor > 0 ? property.floor + "/" + (property.totalFloors || "—") + " этаж" : "",
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs uppercase tracking-wider text-[#a34d68]">
                      {categoryLabels[property.category] + (property.complex ? " · " + property.complex : "")}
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
                    {property.landmark && <p className="mt-2 text-sm text-[#806b74]">{property.landmark}</p>}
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
