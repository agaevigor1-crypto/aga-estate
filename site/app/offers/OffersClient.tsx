"use client";

import Link from "next/link";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { nrgSpecialOffers, offersSheetDate } from "../lib/nrg-special-offers";

export default function OffersClient() {
  const { language } = useSiteLanguage();
  return <section className="mx-auto max-w-6xl px-5 py-10">
    <h1 className="text-3xl font-semibold sm:text-5xl">{siteText(language, "Специальные предложения", "Maxsus takliflar", "Special offers")}</h1>
    <p className="mt-3 max-w-2xl text-[#6c525d]">
      {siteText(language, "Скидки и рассрочка на квартиры по таблице NRG BI от", "NRG BI jadvalidagi kvartiralar uchun chegirma va bo‘lib to‘lash shartlari, sana:", "Discounts and installment plans from the NRG BI sheet, updated")} <time dateTime={offersSheetDate}>15.12.2026</time>.
      {siteText(language, "Наличие квартир, условия и срок действия уточняйте перед покупкой.", "Xarid qilishdan oldin mavjudlik, shartlar va amal qilish muddatini aniqlashtiring.", "Confirm availability, terms and expiration before purchase.")}
    </p>
    <Link href="/mortgage" className="mt-4 inline-block font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</Link>
    <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {nrgSpecialOffers.map((offer) => (
        <article key={offer.id} id={offer.id} className="scroll-mt-44 rounded-2xl border border-[#eadde1] bg-white p-5">
          <h2 className="font-semibold">{offer.project}</h2>
          {offer.selectedUnits && <p className="mt-1 text-xs text-[#6c525d]">{siteText(language, "Для отдельных квартир", "Ayrim kvartiralar uchun", "Selected apartments only")}</p>}
          <p className="mt-2 text-sm text-[#6c525d]">{siteText(language, "Первоначальный взнос", "Boshlang‘ich to‘lov", "Down payment")} {offer.fixedDown ? "" : siteText(language, "от ", "", "from ")}{offer.down}%</p>
          <ul className="mt-2 space-y-1 text-sm font-semibold text-[#781e38]">
            {offer.terms.map((term) => <li key={term.months}>{siteText(language, "Скидка", "Chegirma", "Discount")} {term.discount}% · {term.months} {siteText(language, "мес. рассрочки", "oy bo‘lib to‘lash", "mo. installments")}</li>)}
          </ul>
        </article>
      ))}
    </div>
    <a href="tel:+998887519999" className="mt-7 inline-flex rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white">{siteText(language, "Уточнить условия", "Shartlarni aniqlashtirish", "Ask about terms")} · +998 88 751 99 99</a>
  </section>;
}
