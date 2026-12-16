"use client";

import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "../components/SiteLanguage";
import Link from "next/link";
import { useState } from "react";
import { calculateMortgage } from "./calculation";
import { mortgagePrograms, mortgageSheetDate } from "./programs";


const fieldClass = "mt-2 w-full rounded-xl border border-[#dfccd3] bg-white px-3 py-3 outline-none focus:border-[#781e38]";

export default function MortgageCalculator({ initialPrice, initialCurrency }: {
  initialPrice: string;
  initialCurrency: "USD" | "UZS";
}) {
  const { language } = useSiteLanguage();
  const inputs = [
  ["price", siteText(language, "Стоимость объекта", "Obyekt qiymati", "Property price"), "80000", "0.01"],
  ["down", siteText(language, "Первоначальный взнос", "Boshlang‘ich to‘lov", "Down payment"), "16000", "0.01"],
  ["rate", siteText(language, "Годовая ставка, %", "Yillik foiz stavkasi, %", "Annual interest rate, %"), siteText(language, "Введите ставку банка", "Bank foiz stavkasini kiriting", "Enter the bank rate"), "0.01"],
  ["years", siteText(language, "Срок, лет", "Muddat, yil", "Term, years"), "20", "1"],
] as const;
  const [currency, setCurrency] = useState(initialCurrency);
  const [values, setValues] = useState({ price: initialPrice, down: "", rate: "", years: "20" });
  const [programId, setProgramId] = useState("");
  const program = mortgagePrograms.find((item) => item.id === programId);
  const price = Number(values.price);
  const estimatedDown = program && price > 0 ? Math.round(price * program.downPercent / 100) : 0;
  const down = values.down === "" ? estimatedDown : Number(values.down);
  const result = values.rate.trim() ? calculateMortgage(price, down, Number(values.rate), Number(values.years)) : null;
  const currencyLabel = currency === "USD" ? "USD" : "сум";
  const formatMoney = (amount: number) => `${amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${currencyLabel}`;

  function selectProgram(id: string) {
    setProgramId(id);
    const selected = mortgagePrograms.find((item) => item.id === id);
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
          {siteText(language, "Банк и программа", "Bank va dastur", "Bank and program")}
          <select className={fieldClass} value={programId} onChange={(event) => selectProgram(event.target.value)}>
            <option value="">{siteText(language, "Свои условия", "O‘z shartlarim", "Custom terms")}</option>
            {mortgagePrograms.map((item) => (
              <option key={item.id} value={item.id}>{item.bank} — {item.name}</option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-xs text-[#6c525d]">
          Таблица программ обновлена <time dateTime={mortgageSheetDate}>15.12.2026</time>. Условия и доступность уточняйте в банке.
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
            {siteText(language, "Валюта расчёта", "Hisob-kitob valyutasi", "Calculation currency")}
            <select className={fieldClass} value={currency} disabled={!!program} onChange={(event) => setCurrency(event.target.value === "UZS" ? "UZS" : "USD")}>
              <option value="USD">{siteText(language, "Доллары США (USD)", "AQSh dollari (USD)", "US dollars (USD)")}</option>
              <option value="UZS">{siteText(language, "Узбекские сумы (UZS)", "O‘zbek so‘mi (UZS)", "Uzbek soum (UZS)")}</option>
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
        {price > 0 && down >= price && <p role="alert" className="mt-4 text-sm text-red-800">{siteText(language, "Взнос должен быть меньше стоимости объекта.", "Boshlang‘ich to‘lov obyekt narxidan kam bo‘lishi kerak.", "Down payment must be lower than the property price.")}</p>}
        {program && price - down > program.limit && <p className="mt-4 text-sm text-red-800">Сумма кредита выше лимита в таблице программ.</p>}
        {program && Number(values.years) * 12 > program.maxMonths && <p className="mt-4 text-sm text-red-800">{siteText(language, "Срок выше указанного в таблице программ.", "Muddat dasturlar jadvalidagi muddatdan uzun.", "Term exceeds the program limit.")}</p>}
      </form>
      <section aria-label="Результат расчёта" className="rounded-2xl bg-[#28171e] p-5 text-white sm:p-6">
        <div aria-live="polite">
          <h2 className="text-sm text-[#e0b3bf]">{siteText(language, "Ежемесячный платёж", "Oylik to‘lov", "Monthly payment")}</h2>
          <p className="mt-2 break-words text-3xl font-bold">{result ? formatMoney(result.payment) : "—"}</p>
          {result ? (
            <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><dt>{siteText(language, "Сумма кредита", "Kredit summasi", "Loan amount")}</dt><dd>{formatMoney(result.principal)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt>{siteText(language, "Переплата по процентам", "Foizlar bo‘yicha ortiqcha to‘lov", "Total interest")}</dt><dd>{formatMoney(result.interest)}</dd></div>
            </dl>
          ) : <p className="mt-4 text-sm text-[#dfcbd1]">{siteText(language, "Заполните условия, чтобы увидеть расчёт.", "Hisob-kitobni ko‘rish uchun shartlarni kiriting.", "Enter the terms to see your estimate.")}</p>}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#dfcbd1]">{siteText(language, "Расчёт равными ежемесячными платежами. Комиссии и страховка не учтены.", "Hisob teng oylik to‘lovlar asosida. Komissiya va sug‘urta hisobga olinmagan.", "Estimate uses equal monthly payments. Fees and insurance are excluded.")}</p>
        <Link href={currency === "USD" && Number.isFinite(price) && price > 0 ? `/catalog?category=sale&maxPrice=${price}` : "/catalog?category=sale"}
          className="mt-5 inline-flex rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">
          {siteText(language, "Подобрать жильё", "Uy tanlash", "Browse properties")}
        </Link>
      </section>
    </div>
  );
}
