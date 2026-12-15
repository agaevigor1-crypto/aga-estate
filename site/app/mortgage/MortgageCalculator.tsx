"use client";

import Link from "next/link";
import { useState } from "react";
import { calculateMortgage } from "./calculation";
import { mortgagePrograms as defaultPrograms, mortgageSheetDate, type MortgageProgram } from "./programs";

const inputs = [
  ["price", "Стоимость объекта", "80000", "0.01"],
  ["down", "Первоначальный взнос", "16000", "0.01"],
  ["rate", "Годовая ставка, %", "Введите ставку банка", "0.01"],
  ["years", "Срок, лет", "20", "1"],
] as const;
const fieldClass = "mt-2 w-full rounded-xl border border-[#dfccd3] bg-white px-3 py-3 outline-none focus:border-[#781e38]";

export default function MortgageCalculator({ initialPrice, initialCurrency, programs = defaultPrograms, updatedAt = mortgageSheetDate }: {
  initialPrice: string;
  initialCurrency: "USD" | "UZS";
  programs?: readonly MortgageProgram[];
  updatedAt?: string;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const [values, setValues] = useState({ price: initialPrice, down: "", rate: "", years: "20" });
  const [programId, setProgramId] = useState("");
  const program = programs.find((item) => item.id === programId);
  const price = Number(values.price);
  const estimatedDown = program && price > 0 ? Math.round(price * program.downPercent / 100) : 0;
  const down = values.down === "" ? estimatedDown : Number(values.down);
  const result = values.rate.trim() ? calculateMortgage(price, down, Number(values.rate), Number(values.years)) : null;
  const currencyLabel = currency === "USD" ? "USD" : "сум";
  const formatMoney = (amount: number) => `${amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${currencyLabel}`;

  function selectProgram(id: string) {
    setProgramId(id);
    const selected = programs.find((item) => item.id === id);
    if (!selected) return;
    setCurrency("UZS");
    setValues((current) => ({
      price: currency === "UZS" ? current.price : "",
      down: "",
      years: String(selected.exampleMonths / 12),
      rate: "",
    }));
  }

  return (
    <div className="mt-7 grid gap-5 md:grid-cols-2">
      <form onSubmit={(event) => event.preventDefault()} className="rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-6">
        <label className="block text-sm">
          Банк и программа
          <select className={fieldClass} value={programId} onChange={(event) => selectProgram(event.target.value)}>
            <option value="">Свои условия</option>
            {programs.map((item) => (
              <option key={item.id} value={item.id}>{item.bank} — {item.name}</option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-xs text-[#6c525d]">
          Условия обновлены при последней загрузке: <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" })}</time>. Уточняйте ставку и доступность в банке.
        </p>
        {program && (
          <div className="mt-3 space-y-1 rounded-xl bg-[#faf3f6] p-3 text-sm text-[#4b3540]">
            <p>{program.kind} · до {program.limit.toLocaleString("ru-RU")} сум · до {program.maxMonths} мес.</p>
            <p>{program.rates}</p>
            <p>Взнос в примере: {program.downPercent}%. Для расчёта введите ставку для выбранного сценария.</p>
          </div>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            Валюта расчёта
            <select className={fieldClass} value={currency} disabled={!!program} onChange={(event) => setCurrency(event.target.value === "UZS" ? "UZS" : "USD")}>
              <option value="USD">Доллары США (USD)</option>
              <option value="UZS">Узбекские сумы (UZS)</option>
            </select>
          </label>
          {inputs.map(([key, label, placeholder, step]) => (
            <label className="text-sm" key={key}>
              {label}
              <input className={fieldClass} type="number" inputMode={key === "years" ? "numeric" : "decimal"}
                min={key === "years" ? 1 : 0} step={step}
                placeholder={key === "down" && program && estimatedDown > 0 ? String(estimatedDown) : placeholder}
                value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
            </label>
          ))}
        </div>
        {price > 0 && down >= price && <p role="alert" className="mt-4 text-sm text-red-800">Взнос должен быть меньше стоимости объекта.</p>}
        {program && price - down > program.limit && <p className="mt-4 text-sm text-red-800">Сумма кредита выше лимита в таблице программ.</p>}
        {program && Number(values.years) * 12 > program.maxMonths && <p className="mt-4 text-sm text-red-800">Срок выше указанного в таблице программ.</p>}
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
