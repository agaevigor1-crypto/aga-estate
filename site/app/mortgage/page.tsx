import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import MortgageCalculator from "./MortgageCalculator";

export const metadata: Metadata = {
  title: "Калькулятор ипотеки в Ташкенте",
  description: "Рассчитайте ежемесячный платёж, сумму кредита и переплату по заданным условиям. Бесплатный калькулятор A.G.A. Estate.",
  alternates: { canonical: "/mortgage" },
};

export default async function MortgagePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { price, currency } = await searchParams;
  const value = typeof price === "string" ? Number(price) : NaN;
  const initialPrice = Number.isFinite(value) && value > 0 ? String(value) : "";
  const initialCurrency = currency === "UZS" ? "UZS" : "USD";
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <Link href="/catalog" className="text-sm font-semibold text-[#781e38] underline underline-offset-4">Каталог недвижимости</Link>
        <h1 className="mt-4 text-3xl font-semibold sm:text-5xl">Калькулятор ипотеки</h1>
        <p className="mt-3 max-w-2xl text-[#6c525d]">Укажите стоимость жилья, первоначальный взнос, срок и ставку банка. Суммы вводите в одной валюте.</p>
        <MortgageCalculator key={initialPrice + initialCurrency} initialPrice={initialPrice} initialCurrency={initialCurrency} />
      </div>
    </main>
  );
}
