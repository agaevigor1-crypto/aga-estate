"use client";

import Link from "next/link";
import { useState } from "react";
import { calculateMortgage, calculateMortgageForMonths } from "./calculation";
import { mortgagePrograms as defaultPrograms, mortgageSheetDate, type MortgageProgram, type MortgageRatePlan } from "./programs";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

const fieldClass = "mt-2 w-full rounded-xl border border-[#dfccd3] bg-white px-3 py-3 outline-none focus:border-[#781e38]";

export default function MortgageCalculator({ initialPrice, initialCurrency, programs = defaultPrograms, updatedAt = mortgageSheetDate }: {
  initialPrice: string;
  initialCurrency: "USD" | "UZS";
  programs?: readonly MortgageProgram[];
  updatedAt?: string;
}) {
  const { language } = useSiteLanguage();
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
  const currencyLabel = currency === "USD" ? "USD" : siteText(language, "сум", "so‘m", "UZS");
  const formatMoney = (amount: number) => `${amount.toLocaleString(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU", { maximumFractionDigits: 2 })} ${currencyLabel}`;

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
          {siteText(language, "Банк и программа", "Bank va dastur", "Bank and program")}
          <select className={fieldClass} value={programId} onChange={(event) => selectProgram(event.target.value)}>
            <option value="">{siteText(language, "Свои условия", "O‘z shartlarim", "Custom terms")}</option>
            {programs.map((item) => <option key={item.id} value={item.id}>{item.bank} — {item.name}</option>)}
          </select>
        </label>
        <p className="mt-2 text-xs text-[#6c525d]">
          {siteText(language, "Условия обновлены при последней загрузке:", "Shartlar oxirgi yuklangan sana:", "Terms last updated:")} <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU", { timeZone: "Asia/Tashkent" })}</time>. {siteText(language, "Сверьте детали с банком.", "Batafsil ma’lumotni bankdan tekshiring.", "Confirm details with the bank.")}
        </p>
        {program && <div className="mt-3 space-y-1 rounded-xl bg-[#faf3f6] p-3 text-sm text-[#4b3540]">
          <p>{program.kind} · лимит до {program.limit.toLocaleString("ru-RU")} сум · срок до {program.maxMonths} мес.</p>
          <p>{program.rates}</p>
          {chosenPlan && <p>Кредит разбит на части: ставка для каждой части выбирается по порогам и условиям программы.</p>}
        </div>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {program && availableDownPayments.length > 0 && <label className="text-sm">
            {siteText(language, "Первоначальный взнос", "Boshlang‘ich to‘lov", "Down payment")}
            <select className={fieldClass} value={downPercent} onChange={(event) => changeDownPayment(Number(event.target.value))}>
              {availableDownPayments.map((value) => <option key={value} value={value}>{value}%</option>)}
            </select>
          </label>}
          {program && availableTerms.length > 0 && <label className="text-sm">
            {siteText(language, "Срок по программе", "Dastur muddati", "Program term")}
            <select className={fieldClass} value={Number(values.years) * 12} onChange={(event) => changeTerm(Number(event.target.value))}>
              {availableTerms.map((months) => <option key={months} value={months}>{months} {siteText(language, "месяцев", "oy", "months")}</option>)}
            </select>
          </label>}
          <label className="block text-sm sm:col-span-2">
            {siteText(language, "Валюта расчёта", "Hisob-kitob valyutasi", "Calculation currency")}
            <select className={fieldClass} value={currency} disabled={!!program} onChange={(event) => setCurrency(event.target.value === "UZS" ? "UZS" : "USD")}>
              <option value="USD">{siteText(language, "Доллары США (USD)", "AQSh dollari (USD)", "US dollars (USD)")}</option>
              <option value="UZS">{siteText(language, "Узбекские сумы (UZS)", "O‘zbek so‘mi (UZS)", "Uzbek soum (UZS)")}</option>
            </select>
          </label>
          <label className="text-sm">{siteText(language, "Стоимость объекта", "Obyekt qiymati", "Property price")}
            <input className={fieldClass} type="number" min="1" step="0.01" value={values.price}
              onChange={(event) => setValues((current) => ({ ...current, price: event.target.value }))} />
          </label>
          <label className="text-sm">{siteText(language, "Первоначальный взнос, сумма", "Boshlang‘ich to‘lov summasi", "Down payment amount")}
            <input className={fieldClass} type="number" min="0" step="0.01"
              placeholder={estimatedDown > 0 ? String(estimatedDown) : siteText(language, "Введите сумму", "Summani kiriting", "Enter amount")} value={values.down}
              onChange={(event) => setValues((current) => ({ ...current, down: event.target.value }))} />
          </label>
          {chosenPlan && <div className="sm:col-span-2 rounded-xl border border-[#eadde1] bg-[#fffafb] p-3 text-sm">
            <p className="font-semibold">{siteText(language, "Ставки по взносу", "Boshlang‘ich to‘lov stavkalari", "Rates for down payment")} {chosenPlan.downPercent}%</p>
            <ul className="mt-2 space-y-1">{plannedParts?.parts.map((part, index) => <li key={index} className="flex flex-wrap justify-between gap-2">
              <span>{siteText(language, "Часть кредита", "Kredit qismi", "Loan portion")} {part.amount.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} · {part.rate}% · {part.months} {siteText(language, "мес.", "oy", "mo.")}</span>
              <span>{formatMoney(part.payment)} {siteText(language, "в месяц", "oyiga", "per month")}</span>
            </li>)}</ul>
          </div>}
          {!chosenPlan && <label className="text-sm">{siteText(language, "Годовая ставка, %", "Yillik foiz stavkasi, %", "Annual interest rate, %")}
            <input className={fieldClass} type="number" min="0" step="0.01" placeholder={siteText(language, "Введите ставку банка", "Bank foiz stavkasini kiriting", "Enter the bank rate")} value={values.rate}
              onChange={(event) => setValues((current) => ({ ...current, rate: event.target.value }))} />
          </label>}
          {!chosenPlan && <label className="text-sm">{siteText(language, "Срок, лет", "Muddat, yil", "Term, years")}
            <input className={fieldClass} type="number" min="1" step="1" value={values.years}
              onChange={(event) => setValues((current) => ({ ...current, years: event.target.value }))} />
          </label>}
        </div>
        {price > 0 && down >= price && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Взнос должен быть меньше стоимости объекта.", "Boshlang‘ich to‘lov obyekt narxidan kam bo‘lishi kerak.", "Down payment must be lower than the property price.")}</p>}
        {program && price > 0 && principal > program.limit && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Сумма кредита выше лимита программы.", "Kredit summasi dastur limitidan yuqori.", "Loan amount exceeds the program limit.")}</p>}
        {chosenPlan && price > 0 && down < price && !planCovered && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Сумма кредита выше диапазона в таблице условий.", "Kredit summasi shartlar jadvalidagi diapazondan yuqori.", "Loan amount exceeds the range in the terms table.")}</p>}
        {program && !chosenPlan && Number(values.years) * 12 > program.maxMonths && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Срок выше указанного в таблице программ.", "Muddat dasturlar jadvalidagi muddatdan uzun.", "Term exceeds the program limit.")}</p>}
      </form>
      <section aria-label={siteText(language, "Результат расчёта", "Hisob-kitob natijasi", "Calculation result")} className="rounded-2xl bg-[#28171e] p-5 text-white sm:p-6">
        <div aria-live="polite">
          <h2 className="text-sm text-[#e0b3bf]">{siteText(language, "Ежемесячный платёж", "Oylik to‘lov", "Monthly payment")}</h2>
          <p className="mt-2 break-words text-3xl font-bold">{result ? formatMoney(result.payment) : "—"}</p>
          {result ? <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><dt>{siteText(language, "Сумма кредита", "Kredit summasi", "Loan amount")}</dt><dd>{formatMoney(result.principal)}</dd></div>
            <div className="flex flex-wrap justify-between gap-2"><dt>{siteText(language, "Переплата по процентам", "Foizlar bo‘yicha ortiqcha to‘lov", "Total interest")}</dt><dd>{formatMoney(result.interest)}</dd></div>
          </dl> : <p className="mt-4 text-sm text-[#dfcbd1]">{siteText(language, "Заполните условия, чтобы увидеть расчёт.", "Hisob-kitobni ko‘rish uchun shartlarni kiriting.", "Enter the terms to see your estimate.")}</p>}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#dfcbd1]">{siteText(language, "Расчёт равными ежемесячными платежами. Комиссии и страховка не учтены.", "Hisob teng oylik to‘lovlar asosida. Komissiya va sug‘urta hisobga olinmagan.", "Estimate uses equal monthly payments. Fees and insurance are excluded.")}</p>
        <Link href={currency === "USD" && Number.isFinite(price) && price > 0 ? `/catalog?category=sale&maxPrice=${price}` : "/catalog?category=sale"}
          className="mt-5 inline-flex rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">{siteText(language, "Подобрать жильё", "Uy tanlash", "Browse properties")}</Link>
      </section>
    </div>
  );
}
