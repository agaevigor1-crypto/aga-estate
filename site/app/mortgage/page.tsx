import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import MortgageCalculator from "./MortgageCalculator";
import { mortgagePrograms as defaults } from "./programs";
import { supabase } from "../lib/supabase";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata: Metadata = {
  title: "Калькулятор ипотеки в Ташкенте",
  description: "Рассчитайте ежемесячный платёж, сумму кредита и переплату по заданным условиям. Бесплатный калькулятор A.G.A. Estate.",
  alternates: { canonical: "/mortgage" },
};

export default async function MortgagePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { price, currency } = await searchParams;
  const language = await getSiteLanguage();
  const value = typeof price === "string" ? Number(price) : NaN;
  const initialPrice = Number.isFinite(value) && value > 0 ? String(value) : "";
  const initialCurrency = currency === "UZS" ? "UZS" : "USD";
  const { data: latest } = await supabase.from("mortgage_program_updates").select("programs,uploaded_at")
    .order("uploaded_at", { ascending: false }).limit(1).maybeSingle();
  const programs = Array.isArray(latest?.programs) ? latest.programs as (typeof defaults[number])[] : defaults;
  const updatedAt = typeof latest?.uploaded_at === "string" ? latest.uploaded_at : "2026-12-15";
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <Link href="/catalog" className="text-sm font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Каталог недвижимости", "Ko‘chmas mulk katalogi", "Property listings")}</Link>
        <h1 className="mt-4 text-3xl font-semibold sm:text-5xl">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</h1>
        <p className="mt-3 max-w-2xl text-[#6c525d]">{siteText(language, "Укажите стоимость жилья, первоначальный взнос, срок и ставку банка. Суммы вводите в одной валюте.", "Uy narxi, boshlang‘ich to‘lov, muddat va bank foizini kiriting. Barcha summalarni bir valyutada kiriting.", "Enter the property price, down payment, term and bank rate. Use the same currency for all amounts.")}</p>
        <MortgageCalculator key={initialPrice + initialCurrency} initialPrice={initialPrice} initialCurrency={initialCurrency} programs={programs} updatedAt={updatedAt} />
      </div>
    </main>
  );
}
