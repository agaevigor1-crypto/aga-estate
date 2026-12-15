import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import { nrgSpecialOffers, offersSheetDate } from "../lib/nrg-special-offers";

export const metadata: Metadata = {
  title: "Специальные предложения на квартиры в Ташкенте",
  description: "Подборка скидок и вариантов рассрочки на квартиры по таблице NRG BI.",
  alternates: { canonical: "/offers" },
};

export default function OffersPage() {
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-semibold sm:text-5xl">Специальные предложения</h1>
        <p className="mt-3 max-w-2xl text-[#6c525d]">
          Скидки и рассрочка на квартиры по таблице NRG BI от <time dateTime={offersSheetDate}>15.12.2026</time>.
          Наличие квартир, условия и срок действия уточняйте перед покупкой.
        </p>
        <Link href="/mortgage" className="mt-4 inline-block font-semibold text-[#781e38] underline underline-offset-4">Калькулятор ипотеки</Link>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nrgSpecialOffers.map((offer) => (
            <article key={offer.id} id={offer.id} className="scroll-mt-44 rounded-2xl border border-[#eadde1] bg-white p-5">
              <h2 className="font-semibold">{offer.project}</h2>
              {offer.selectedUnits && <p className="mt-1 text-xs text-[#6c525d]">Для отдельных квартир</p>}
              <p className="mt-2 text-sm text-[#6c525d]">Первоначальный взнос {offer.fixedDown ? "" : "от "}{offer.down}%</p>
              <ul className="mt-2 space-y-1 text-sm font-semibold text-[#781e38]">
                {offer.terms.map((term) => <li key={term.months}>Скидка {term.discount}% · {term.months} мес. рассрочки</li>)}
              </ul>
            </article>
          ))}
        </div>
        <a href="tel:+998887519999" className="mt-7 inline-flex rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white">Уточнить условия · +998 88 751 99 99</a>
      </section>
    </main>
  );
}
