"use client";

import Link from "next/link";
import { useState } from "react";
import { calculateMortgage, calculateMortgageForMonths } from "./calculation";
import { mortgagePrograms as defaultPrograms, mortgageSheetDate, type MortgageProgram, type MortgageRatePlan } from "./programs";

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
  const [downPercent, setDownPercent] = useState(30);
  const [ratePlanId, setRatePlanId] = useState("");
  const program = programs.find((item) => item.id === programId);
  const ratePlans = program?.ratePlans ?? [];
  const availableDownPayments = [...new Set(ratePlans.map((plan) => plan.downPercent))].sort((a, b) => a - b);
  const plansForDownPayment = ratePlans.filter((plan) => plan.downPercent === downPercent);
  const availableTerms = [...new Set(plansForDownPayment.map((plan) => plan.months))].sort((a, b) => a - b);
  const chosenPlan: MortgageRatePlan | undefined = plansForDownPayment.find((plan) => plan.id === ratePlanId)
    ?? plansForDownPayment.find((plan) => plan.months === Number(values.years) * 12)
    ?? plansForDownPayment[0];

  const price = Number(values.price);
  const estimatedDown = program && price > 0 ? Math.round(price * downPercent / 100) : 0;
  const down = values.down === "" ? estimatedDown : Number(values.down);
  const principal = price - down;
  const planCovered = !!chosenPlan && principal <= (chosenPlan.segments.at(-1)?.loanUpTo ?? 0);
  const plannedParts = chosenPlan && planCovered && price > 0 && down < price ? chosenPlan.segments.reduce((state, segment) => {
    const amount = Math.max(0, Math.min(principal, segment.loanUpTo) - state.cumulative);
    const result = amount > 0 ? calculateMortgageForMonths(amount, segment.rate, segment.months) : null;
    return {
      cumulative: segment.loanUpTo,
      payment: state.payment + (result?.payment ?? 0),
      interest: state.interest + (result?.interest ?? 0),
      parts: amount > 0 ? [...state.parts, { amount, rate: segment.rate, months: segment.months, payment: result?.payment ?? 0 }] : state.parts,
    };
  }, { cumulative: 0, payment: 0, interest: 0, parts: [] as { amount: number; rate: number; months: number; payment: number }[] }) : null;
  const manualResult = !chosenPlan && values.rate.trim() ? calculateMortgage(price, down, Number(values.rate), Number(values.years)) : null;
  const result = plannedParts ? { principal, payment: plannedParts.payment, interest: plannedParts.interest } : manualResult;
  const currencyLabel = currency === "USD" ? "USD" : "сум";
  const formatMoney = (amount: number) => `${amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${currencyLabel}`;

  function selectProgram(id: string) {
    setProgramId(id);
    const selected = programs.find((item) => item.id === id);
    if (!selected) { setRatePlanId(""); return; }
    const firstPlan = selected.ratePlans?.[0];
    setDownPercent(firstPlan?.downPercent ?? selected.downPercent);
    setRatePlanId(firstPlan?.id ?? "");
    setCurrency("UZS");
    setValues((current) => ({
      price: currency === "UZS" ? current.price : "",
      down: "",
      years: String((firstPlan?.months ?? selected.exampleMonths) / 12),
      rate: "",
    }));
  }

  function changeDownPayment(next: number) {
    const firstPlan = ratePlans.find((plan) => plan.downPercent === next);
    setDownPercent(next);
    setRatePlanId(firstPlan?.id ?? "");
    setValues((current) => ({ ...current, down: "", years: String((firstPlan?.months ?? program?.exampleMonths ?? 240) / 12) }));
  }

  function changeTerm(months: number) {
    const plan = plansForDownPayment.find((item) => item.months === months);
    setRatePlanId(plan?.id ?? "");
    setValues((current) => ({ ...current, years: String(months / 12) }));
  }

  return (
    <div className="mt-7 grid gap-5 md:grid-cols-2">
      <form onSubmit={(event) => event.preventDefault()} className="rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-6">
        <label className="block text-sm">
          Банк и программа
          <select className={fieldClass} value={programId} onChange={(event) => selectProgram(event.target.value)}>
            <option value="">Свои условия</option>
            {programs.map((item) => <option key={item.id} value={item.id}>{item.bank} — {item.name}</option>)}
          </select>
        </label>
        <p className="mt-2 text-xs text-[#6c525d]">
          Условия обновлены при последней загрузке: <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" })}</time>. Сверьте детали с банком.
        </p>
        {program && <div className="mt-3 space-y-1 rounded-xl bg-[#faf3f6] p-3 text-sm text-[#4b3540]">
          <p>{program.kind} · лимит до {program.limit.toLocaleString("ru-RU")} сум · срок до {program.maxMonths} мес.</p>
          <p>{program.rates}</p>
          {chosenPlan && <p>Кредит разбит на части: ставка для каждой части выбирается по порогам и условиям программы.</p>}
        </div>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {program && availableDownPayments.length > 0 && <label className="text-sm">
            Первоначальный взнос
            <select className={fieldClass} value={downPercent} onChange={(event) => changeDownPayment(Number(event.target.value))}>
              {availableDownPayments.map((value) => <option key={value} value={value}>{value}%</option>)}
            </select>
          </label>}
          {program && availableTerms.length > 0 && <label className="text-sm">
            Срок по программе
            <select className={fieldClass} value={Number(values.years) * 12} onChange={(event) => changeTerm(Number(event.target.value))}>
              {availableTerms.map((months) => <option key={months} value={months}>{months} месяцев</option>)}
            </select>
          </label>}
          <label className="block text-sm sm:col-span-2">
            Валюта расчёта
            <select className={fieldClass} value={currency} disabled={!!program} onChange={(event) => setCurrency(event.target.value === "UZS" ? "UZS" : "USD")}>
              <option value="USD">Доллары США (USD)</option>
              <option value="UZS">Узбекские сумы (UZS)</option>
            </select>
          </label>
          <label className="text-sm">Стоимость объекта
            <input className={fieldClass} type="number" min="1" step="0.01" value={values.price}
              onChange={(event) => setValues((current) => ({ ...current, price: event.target.value }))} />
          </label>
          <label className="text-sm">Первоначальный взнос, сумма
            <input className={fieldClass} type="number" min="0" step="0.01"
              placeholder={estimatedDown > 0 ? String(estimatedDown) : "Введите сумму"} value={values.down}
              onChange={(event) => setValues((current) => ({ ...current, down: event.target.value }))} />
          </label>
          {chosenPlan && <div className="sm:col-span-2 rounded-xl border border-[#eadde1] bg-[#fffafb] p-3 text-sm">
            <p className="font-semibold">Ставки по взносу {chosenPlan.downPercent}%</p>
            <ul className="mt-2 space-y-1">{plannedParts?.parts.map((part, index) => <li key={index} className="flex flex-wrap justify-between gap-2">
              <span>Часть кредита {part.amount.toLocaleString("ru-RU")} · {part.rate}% · {part.months} мес.</span>
              <span>{formatMoney(part.payment)} в месяц</span>
            </li>)}</ul>
          </div>}
          {!chosenPlan && <label className="text-sm">Годовая ставка, %
            <input className={fieldClass} type="number" min="0" step="0.01" placeholder="Введите ставку банка" value={values.rate}
              onChange={(event) => setValues((current) => ({ ...current, rate: event.target.value }))} />
          </label>}
          {!chosenPlan && <label className="text-sm">Срок, лет
            <input className={fieldClass} type="number" min="1" step="1" value={values.years}
              onChange={(event) => setValues((current) => ({ ...current, years: event.target.value }))} />
          </label>}
        </div>
        {price > 0 && down >= price && <p role="alert" className="mt-4 text-sm text-red-800">Взнос должен быть меньше стоимости объекта.</p>}
        {program && price > 0 && principal > program.limit && <p role="alert" className="mt-4 text-sm text-red-800">Сумма кредита выше лимита программы.</p>}
        {chosenPlan && price > 0 && down < price && !planCovered && <p role="alert" className="mt-4 text-sm text-red-800">Сумма кредита выше диапазона в таблице условий.</p>}
        {program && !chosenPlan && Number(values.years) * 12 > program.maxMonths && <p role="alert" className="mt-4 text-sm text-red-800">Срок выше указанного в таблице программ.</p>}
      </form>
      <section aria-label="Результат расчёта" className="rounded-2xl bg-[#28171e] p-5 text-white sm:p-6">
        <div aria-live="polite">
          <h2 className="text-sm text-[#e0b3bf]">Ежемесячный платёж</h2>
          <p className="mt-2 break-words text-3xl font-bold">{result ? formatMoney(result.payment) : "—"}</p>
          {result ? <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><dt>Сумма кредита</dt><dd>{formatMoney(result.principal)}</dd></div>
            <div className="flex flex-wrap justify-between gap-2"><dt>Переплата по процентам</dt><dd>{formatMoney(result.interest)}</dd></div>
          </dl> : <p className="mt-4 text-sm text-[#dfcbd1]">Заполните условия, чтобы увидеть расчёт.</p>}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#dfcbd1]">Расчёт равными ежемесячными платежами. Комиссии и страховка не учтены.</p>
        <Link href={currency === "USD" && Number.isFinite(price) && price > 0 ? `/catalog?category=sale&maxPrice=${price}` : "/catalog?category=sale"}
          className="mt-5 inline-flex rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">Подобрать жильё</Link>
      </section>
    </div>
  );
}
