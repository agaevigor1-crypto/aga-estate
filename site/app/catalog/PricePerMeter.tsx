"use client";

import { siteText } from "../lib/site-language";
import type { SiteLanguage } from "../components/SiteLanguage";
import type { PublicProperty } from "../lib/public-properties";
import { median, weeklyTrend } from "../lib/price-trend";

// Диапазоны из открытого обзора (III квартал 2026). Методику источник не раскрывает.
const SOURCE = "https://domtut.uz/blog/ceny-na-nedvizhimost-v-tashkente-3-kvartal-2026";
const districts: [name: string, stem: string, range: string][] = [
  ["Мирабадский", "мираб", "1 450 – 2 200"],
  ["Яккасарайский", "яккасара", "1 300 – 1 850"],
  ["Шайхантахурский", "шайхан", "1 250 – 1 750"],
  ["Мирзо-Улугбекский", "улугбек", "1 150 – 1 650"],
  ["Юнусабадский", "юнусаб", "1 050 – 1 450"],
  ["Чиланзарский", "чиланзар", "980 – 1 350"],
  ["Яшнабадский", "яшнаб", "920 – 1 300"],
  ["Алмазарский", "алмазар", "900 – 1 250"],
  ["Учтепинский", "учтеп", "850 – 1 150"],
  ["Сергелийский", "сергел", "780 – 1 050"],
  ["Янгихаётский", "янгиха", "720 – 950"],
];

export default function PricePerMeter({ language, properties }: { language: SiteLanguage; properties: PublicProperty[] }) {
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  // Только квартиры на продажу в долларах с правдоподобной площадью и ценой.
  const flats = properties.filter(p => p.dealType === "sale" && p.propertyType === "apartment"
    && p.currency === "USD" && p.area >= 15 && p.price >= 5000);
  const meter = (list: PublicProperty[]) => median(list.map(p => p.price / p.area));
  const trendMark = (list: PublicProperty[]) => {
    const trend = weeklyTrend(list);
    if (!trend) return null;
    const label = trend > 0 ? t("выше за 7 дней на", "7 kunda oshdi", "up over 7 days by") : t("ниже за 7 дней на", "7 kunda tushdi", "down over 7 days by");
    return (
      <span className="ml-1 text-xs text-[#765d67]" aria-label={`${label} ${Math.abs(trend)}%`}>
        {trend > 0 ? "↑" : "↓"} {Math.abs(trend)}%
      </span>
    );
  };
  const complexes = Array.from(new Set(flats.map(p => p.complex.trim()).filter(Boolean)))
    .map(name => ({ name, list: flats.filter(p => p.complex.trim() === name) }))
    .filter(item => item.list.length >= 2);

  return (
    <details className="mb-10 rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm">
      <summary className="cursor-pointer text-lg font-semibold text-[#781e38]">📊 {t("Цены за м² по районам", "Tumanlar bo‘yicha m² narxi", "Price per m² by district")}</summary>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[#765d67]">
            <tr>
              <th className="py-2 pr-3">{t("Район", "Tuman", "District")}</th>
              <th className="py-2 pr-3">{t("Обзор рынка, $/м²", "Bozor sharhi, $/m²", "Market review, $/m²")}</th>
              <th className="py-2">{t("Наши объявления", "Bizning e’lonlar", "Our listings")}</th>
            </tr>
          </thead>
          <tbody>
            {districts.map(([name, stem, range]) => {
              const list = flats.filter(p => p.district.toLowerCase().includes(stem));
              return (
                <tr key={name} className="border-t border-[#f0e6e9]">
                  <td className="py-2 pr-3">{name}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{range}</td>
                  <td className="py-2 whitespace-nowrap">{list.length >= 3 ? <>≈ {meter(list)} $ ({list.length}){trendMark(list)}</> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {complexes.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-medium">{t("По жилым комплексам (наши объявления)", "Turar joy majmualari bo‘yicha", "By residential complex")}</summary>
          <ul className="mt-2 text-sm">
            {complexes.map(({ name, list }) => <li key={name} className="border-t border-[#f0e6e9] py-1">{name}: ≈ {meter(list)} $ ({list.length})</li>)}
          </ul>
        </details>
      )}
      <p className="mt-3 text-xs text-[#765d67]">
        {t("Ориентир, не оценка квартиры. Обзор рынка за III квартал 2026: ", "Taxminiy ko‘rsatkich. 2026-yil III chorak sharhi: ", "A guide only. Market review for Q3 2026: ")}
        <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="underline">domtut.uz</a>
        {t(". «Наши объявления» — медиана цен предложения, в скобках число объявлений. Стрелка показывает, как объявления за последние 7 дней сдвинули медиану.", ". E’lonlarimiz — mediana narx. Strelka: oxirgi 7 kundagi e’lonlar medianani qanday o‘zgartirgani.", ". Our listings: median asking price. The arrow shows how listings from the last 7 days moved the median.")}
      </p>
    </details>
  );
}
