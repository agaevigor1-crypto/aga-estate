"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicCategory, PublicProperty } from "../lib/public-properties";
import { getUrgencyOption } from "../lib/urgency";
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
          <Link href="/" className="text-2xl font-bold tracking-[0.18em] text-[#781e38]">
            A.G.A.<span className="block text-[9px] tracking-[0.55em]">ESTATE</span>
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
              <select value={district} onChange={(event) => setDistrict(event.target.value)} className={fieldClass}>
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
                  {property.photos[0] ? (
                    <img src={property.photos[0]} alt={property.title} className="h-64 w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-64 w-full items-center justify-center bg-[#f1e7ea] text-sm text-[#806b74]">Фотографии пока не добавлены</div>
                  )}
                  <div className="p-5">
                    <p className="mb-2 text-xs uppercase tracking-wider text-[#a34d68]">
                      {categoryLabels[property.category]}{property.complex ? ` · ${property.complex}` : ""}
                    </p>
                    {property.urgency && (
                      <span className={"mb-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold " + getUrgencyOption(property.urgency).badgeClasses}>
                        {getUrgencyOption(property.urgency).label}
                      </span>
                    )}
                    <h3 className="text-lg font-semibold">{property.title}</h3>
                    {property.landmark && <p className="mt-2 text-sm text-[#806b74]">{property.landmark}</p>}
                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#654d58]">
                      {property.rooms > 0 && <span>{property.rooms} комн.</span>}
                      {property.area > 0 && <span>{property.area} м²</span>}
                      {property.floor > 0 && <span>{property.floor}/{property.totalFloors || "—"} этаж</span>}
                    </div>
                    <p className="mt-5 border-t border-[#eee5e8] pt-4 text-2xl font-semibold text-[#781e38]">
                      {property.price.toLocaleString("ru-RU")} {property.currency === "USD" ? "у.е." : property.currency}
                    </p>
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
