import type { Metadata } from "next";
import { siteText } from "../lib/site-language";
import { getSiteLanguage } from "../lib/site-language-server";
import Link from "next/link";
import MortgageCalculator from "./MortgageCalculator";
import { loadMortgageSettings } from "./load-settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Калькулятор ипотеки в Ташкенте | A.G.A. Estate",
  description: "Рассчитайте ежемесячный платёж, сумму кредита и переплату по заданным условиям. Бесплатный калькулятор A.G.A. Estate.",
  alternates: { canonical: "/mortgage" },
};

export default async function MortgagePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [language, settings] = await Promise.all([getSiteLanguage(), loadMortgageSettings()]);
  const { price, currency } = await searchParams;
  const value = typeof price === "string" ? Number(price) : NaN;
  const initialPrice = Number.isFinite(value) && value > 0 ? String(value) : "";
  const initialCurrency = currency === "USD" ? "USD" : "UZS";
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <p className="mb-3 text-sm font-bold tracking-wider text-[#781e38]">A.G.A. Estate</p>
        <Link href="/catalog" className="text-sm font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Каталог недвижимости", "Ko‘chmas mulk katalogi", "Property listings")}</Link>
        <h1 className="mt-4 text-3xl font-semibold sm:text-5xl">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</h1>
        <p className="mt-3 max-w-2xl text-[#6c525d]">{siteText(language, "Сравните ипотечные программы по сумме кредита, первоначальному взносу и сроку.", "Kredit summasi, boshlang‘ich to‘lov va muddat bo‘yicha ipoteka dasturlarini solishtiring.", "Compare mortgage programs by loan amount, down payment and term.")}</p>
        <MortgageCalculator key={initialPrice + initialCurrency} initialPrice={initialPrice} initialCurrency={initialCurrency} settings={settings} />
      </div>
    </main>
  );
}
