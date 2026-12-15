import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import MortgageCalculator from "./MortgageCalculator";
import { mortgagePrograms as defaults, type MortgageProgram, type MortgageRatePlan } from "./programs";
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
  const uploadedPrograms = Array.isArray(latest?.programs) ? latest.programs as Partial<MortgageProgram>[] : [];
  const hasUsablePlans = (value: unknown): value is MortgageRatePlan[] => Array.isArray(value) && value.length > 0 && value.every((plan) =>
    typeof plan?.id === "string" && Number.isFinite(plan.downPercent) && Number.isFinite(plan.months)
      && Array.isArray(plan.segments) && plan.segments.length > 0
      && plan.segments.every((segment: MortgageRatePlan["segments"][number]) => Number.isFinite(segment.loanUpTo) && Number.isFinite(segment.rate) && Number.isFinite(segment.months)));
  const defaultIds = new Set(defaults.map((program) => program.id));
  const programs: MortgageProgram[] = [
    ...defaults.map((base) => {
      const uploaded = uploadedPrograms.find((program) => program.id === base.id);
      if (!uploaded) return base;
      const storedPlans = hasUsablePlans(uploaded.ratePlans) ? uploaded.ratePlans : undefined;
      return {
        ...base,
        ...uploaded,
        rates: storedPlans ? uploaded.rates ?? base.rates : base.rates,
        ratePlans: storedPlans ?? base.ratePlans,
      } as MortgageProgram;
    }),
    ...uploadedPrograms.filter((program) => typeof program.id === "string" && !defaultIds.has(program.id as MortgageProgram["id"]))
      .filter((program): program is Partial<MortgageProgram> & Pick<MortgageProgram, "id"> => typeof program.id === "string")
      .map((program) => program as MortgageProgram),
  ];
  const updatedAt = typeof latest?.uploaded_at === "string" ? latest.uploaded_at : "2026-12-15";
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <Link href="/catalog" className="text-sm font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Каталог недвижимости", "Ko‘chmas mulk katalogi", "Property listings")}</Link>
        <h1 className="mt-4 text-3xl font-semibold sm:text-5xl">{siteText(language, "Калькулятор ипотеки", "Ipoteka kalkulyatori", "Mortgage calculator")}</h1>
        <p className="mt-3 max-w-2xl text-[#6c525d]">{siteText(language, "Укажите стоимость и сумму взноса, выберите программу банка. Калькулятор применит подходящий тариф и рассчитает кредитный остаток.", "Uy narxi va boshlang‘ich to‘lov summasini kiriting, bank dasturini tanlang. Kalkulyator mos tarifni qo‘llab, kredit qoldig‘ini hisoblaydi.", "Enter the property price and down payment, then choose a bank program. The calculator applies the matching tariff and calculates the remaining loan.")}</p>
        <MortgageCalculator key={initialPrice + initialCurrency} initialPrice={initialPrice} initialCurrency={initialCurrency} programs={programs} updatedAt={updatedAt} />
      </div>
    </main>
  );
}
