"use client";

import Link from "next/link";
import { useState } from "react";
import { calculateMortgage } from "./calculation";

const inputs = [
  ["price", "Стоимость объекта", "80000", "0.01"],
  ["down", "Первоначальный взнос", "16000", "0.01"],
  ["rate", "Годовая ставка, %", "Введите ставку банка", "0.01"],
  ["years", "Срок, лет", "20", "1"],
] as const;
const fieldClass = "mt-2 w-full rounded-xl border border-[#dfccd3] bg-white px-3 py-3 outline-none focus:border-[#781e38]";

export default function MortgageCalculator({ initialPrice, initialCurrency }: {
  initialPrice: string;
  initialCurrency: "USD" | "UZS";
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const [values, setValues] = useState({ price: initialPrice, down: "", rate: "", years: "20" });
  const price = Number(values.price);
  const down = Number(values.down);
  const result = values.rate.trim() ? calculateMortgage(price, down, Number(values.rate), Number(values.years)) : null;
  const currencyLabel = currency === "USD" ? "USD" : "сум";
  const formatMoney = (amount: number) => `${amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${currencyLabel}`;

  return (
    <div className="mt-7 grid gap-5 md:grid-cols-2">
      <form onSubmit={(event) => event.preventDefault()} className="rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            Валюта расчёта
            <select className={fieldClass} value={currency} onChange={(event) => setCurrency(event.target.value === "UZS" ? "UZS" : "USD")}>
              <option value="USD">Доллары США (USD)</option>
              <option value="UZS">Узбекские сумы (UZS)</option>
            </select>
          </label>
          {inputs.map(([key, label, placeholder, step]) => (
            <label className="text-sm" key={key}>
              {label}
              <input className={fieldClass} type="number" inputMode={key === "years" ? "numeric" : "decimal"}
                min={key === "years" ? 1 : 0} step={step} placeholder={placeholder} value={values[key]}
                onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
            </label>
          ))}
        </div>
        {price > 0 && down >= price && <p role="alert" className="mt-4 text-sm text-red-800">Взнос должен быть меньше стоимости объекта.</p>}
      </form>
      <section aria-label="Результат расчёта" className="rounded-2xl bg-[#28171e] p-5 text-white sm:p-6">
        <div aria-live="polite">
          <h2 className="text-sm text-[#e0b3bf]">Ежемесячный платёж</h2>
          <p className="mt-2 break-words text-3xl font-bold">{result ? formatMoney(result.payment) : "—"}</p>
          {result ? (
            <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><dt>Сумма кредита</dt><dd>{formatMoney(result.principal)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt>Переплата по процентам</dt><dd>{formatMoney(result.interest)}</dd></div>
            </dl>
          ) : <p className="mt-4 text-sm text-[#dfcbd1]">Заполните условия, чтобы увидеть расчёт.</p>}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#dfcbd1]">Расчёт равными ежемесячными платежами. Комиссии и страховка не учтены.</p>
        <Link href={currency === "USD" && Number.isFinite(price) && price > 0 ? `/catalog?category=sale&maxPrice=${price}` : "/catalog?category=sale"}
          className="mt-5 inline-flex rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">
          Подобрать жильё
        </Link>
      </section>
    </div>
  );
}
