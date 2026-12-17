"use client";

import Link from "next/link";
import { useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { calculateMortgage } from "./calculation";
import { type MortgageProgram, type RateRule } from "./programs";
import { formatSheetDate, type MortgageSettings } from "./program-settings";
import { findTariff, paymentSchedule, quoteMortgage, requiredDown, type MortgageInputs, type MortgageQuote } from "./mortgage-rules";

const field = "mt-2 w-full rounded-xl border border-[#dfccd3] bg-white px-3 py-3 outline-none focus:border-[#781e38] focus:ring-1 focus:ring-[#781e38]";
const panel = "rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-6";
const number = (value: string) => value.trim() === "" ? NaN : Number(value);

export default function MortgageCalculator({ initialPrice, initialCurrency, settings }: {
  initialPrice: string;
  initialCurrency: "USD" | "UZS";
  settings: MortgageSettings;
}) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const locale = language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU";
  const fmt = (value: number, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits });
  const money = (value: number) => fmt(value) + " UZS";
  const pct = (value: number) => fmt(value, 2) + "%";
  const [kind, setKind] = useState<MortgageProgram["kind"]>("housing");
  const [bank, setBank] = useState("");
  const [group, setGroup] = useState<"all" | "banks" | "nrg">("all");
  const [basis, setBasis] = useState<"price" | "loan">("price");
  const [amount, setAmount] = useState(initialCurrency === "UZS" ? initialPrice : "");
  const [downUnit, setDownUnit] = useState<"percent" | "amount">("percent");
  const [downValue, setDownValue] = useState("30");
  const [months, setMonths] = useState("240");
  const [phase, setPhase] = useState<MortgageInputs["phase"]>("construction");
  const [coBorrower, setCoBorrower] = useState(false);
  const [income, setIncome] = useState<NonNullable<MortgageInputs["income"]>>("confirmed");
  const [sizPricing, setSizPricing] = useState<"" | "flat" | "split">("");
  const [sizRate, setSizRate] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [cbuRate, setCbuRate] = useState("14");
  const [refinanceRate, setRefinanceRate] = useState("");
  const [maxRate, setMaxRate] = useState("");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [selected, setSelected] = useState("");
  const [usdPrice, setUsdPrice] = useState(initialCurrency === "USD" ? initialPrice : "");
  const [exchange, setExchange] = useState("");
  const [manualCurrency, setManualCurrency] = useState<"USD" | "UZS">(initialCurrency);
  const [manual, setManual] = useState({ price: initialPrice, down: "", rate: "", years: "20" });

  const amountNumber = number(amount);
  const downNumber = number(downValue);
  const downPercent = downUnit === "percent" ? downNumber :
    basis === "price" ? downNumber / amountNumber * 100 : downNumber / (amountNumber + downNumber) * 100;
  const price = basis === "price" ? amountNumber :
    downPercent < 100 ? amountNumber / (1 - downPercent / 100) : NaN;
  const loan = price * (1 - downPercent / 100);
  const input: MortgageInputs = {
    price, downPercent, months: number(months), phase, coBorrower, income,
    cbuRate: number(cbuRate), refinanceRate: refinanceRate.trim() ? number(refinanceRate) : null,
    sizPricing: sizPricing || undefined, sizRate: sizRate.trim() ? number(sizRate) : null,
  };
  const hasAmount = Number.isFinite(amountNumber) && amountNumber > 0;
  const validInput = hasAmount && Number.isFinite(price) && price > 0 &&
    Number.isFinite(downPercent) && downPercent >= 0 && downPercent < 100 &&
    Number.isInteger(input.months) && input.months > 0 && input.months <= 360;
  const availablePrograms = settings.programs.filter((program) => program.kind === kind && (showArchived || !program.archived));
  const hasNrg = availablePrograms.some((program) => program.nrg);
  const kindPrograms = availablePrograms.filter((program) => group === "all" || (group === "nrg" ? program.nrg : !program.nrg));
  const banks = [...new Set(kindPrograms.map((program) => program.bank))];
  const entries = kindPrograms.filter((program) => !bank || program.bank === bank).map((program) => ({
    program, quote: validInput ? quoteMortgage(program, input) : null,
  }));
  const rateCeiling = maxRate.trim() ? number(maxRate) : null;
  const filtered = entries.filter(({ quote }) => {
    if (quote && quote.status === "ineligible" && !showUnavailable) return false;
    if (rateCeiling !== null && validInput && (!quote || quote.status !== "ok" || quote.maxRate > rateCeiling)) return false;
    return true;
  }).sort((a, b) => (a.quote?.status === "ok" ? a.quote.payment : Infinity) -
    (b.quote?.status === "ok" ? b.quote.payment : Infinity));
  const active = filtered.find(({ program }) => program.id === selected) ?? filtered[0];
  const schedule = active?.quote?.status === "ok" ? paymentSchedule(active.quote.parts, input.months) : [];

  function changeKind(next: MortgageProgram["kind"]) {
    setKind(next); setBank(""); setSelected(""); setGroup("all");
    setMonths(next === "housing" ? "240" : next === "parking" ? "36" : "60");
  }
  function changeBasis(next: "price" | "loan") {
    if (validInput) setAmount(String(Math.round(next === "price" ? price : loan)));
    setBasis(next);
  }
  function changeDownUnit(next: "percent" | "amount") {
    if (validInput) setDownValue(next === "percent" ? String(Math.round(downPercent * 100) / 100) : String(Math.round(price - loan)));
    else setDownValue(next === "percent" ? "30" : "");
    setDownUnit(next);
  }
  const kindName = (value: MortgageProgram["kind"]) => value === "housing"
    ? t("Жильё", "Uy-joy", "Housing") : value === "parking"
      ? t("Паркинг и кладовые", "Avtoturargoh va ombor", "Parking and storage")
      : t("Коммерческая недвижимость", "Tijorat ko‘chmas mulki", "Commercial property");
  const bankName = (name: string) => name === "Банк не указан" ? t("Банк не указан", "Bank ko‘rsatilmagan", "Bank unspecified") : name;
  const productName = (program: MortgageProgram) => program.id === "ofb-nadezhnaya"
    ? t("Надёжная ипотека", "Ishonchli ipoteka", "Reliable mortgage")
    : program.id === "infin-nrg" ? t("Ипотека с NRG", "NRG ipotekasi", "NRG mortgage")
      : program.id === "ofb-parking" ? t("Паркинг / кладовка NRG-BI", "NRG-BI avtoturargoh / ombor", "NRG-BI parking / storage")
        : program.id === "ofb-parking-standard" ? t("Паркинг / кладовка · стандарт", "Avtoturargoh / ombor · standart", "Parking / storage · standard") : program.name;
  const ruleText = (rule: RateRule) => {
    const base = typeof rule.base === "number" ? pct(rule.base)
      : rule.base === "cbu+2.5" ? t("ставка ЦБ + 2,5 п.п.", "MB stavkasi + 2,5 f.b.", "CBU rate + 2.5 pp")
        : t("ставка рефинансирования", "qayta moliyalash stavkasi", "refinancing rate");
    if (rule.confirmExcess) return t("16,5% при кредите 420 млн; коммерческая ставка до 21,5%. Уточните порядок применения в банке.",
      "420 mln kredit uchun 16,5%; tijorat stavkasi 21,5% gacha. Bankdan qo‘llanishini aniqlang.",
      "16.5% for a 420m loan; commercial rate up to 21.5%. Confirm how the rates apply with the bank.");
    return rule.threshold && rule.excess !== undefined
      ? t(`${base} на первые ${money(rule.threshold)}, ${pct(rule.excess)} на остаток`,
        `${money(rule.threshold)} gacha ${base}, qoldiq uchun ${pct(rule.excess)}`,
        `${base} on the first ${money(rule.threshold)}, ${pct(rule.excess)} on the remainder`)
      : base;
  };
  const reasonText = (quote: MortgageQuote) => {
    if (quote.reason === "down") return t(`Взнос от ${pct(quote.requiredDown ?? 0)}.`,
      `Boshlang‘ich to‘lov kamida ${pct(quote.requiredDown ?? 0)}.`, `Minimum down payment is ${pct(quote.requiredDown ?? 0)}.`);
    if (quote.reason === "down-range") return t("Для этого взноса уточните другой тариф.", "Bu to‘lov uchun boshqa tarifni aniqlang.", "Confirm the applicable tier for this down payment.");
    if (quote.reason === "co-borrower") return t("Ipoteka-bank требует созаёмщика для самозанятых.", "Ipoteka-bank o‘zini o‘zi band qilganlardan hamqarz oluvchini talab qiladi.", "Ipoteka-bank requires a co-borrower for self-employed applicants.");
    if (quote.reason === "term") return t("Для этого срока нет тарифа.", "Bu muddat uchun tarif yo‘q.", "No tariff for this term.");
    if (quote.reason === "limit") return t("Сумма выше лимита программы.", "Summa dastur limitidan yuqori.", "Loan exceeds the program limit.");
    if (quote.reason === "minimum") return t("Сумма ниже минимума программы.", "Summa dastur minimumidan past.", "Loan is below the program minimum.");
    if (quote.reason === "income") return t("Для этого дохода и суммы условия программы не подтверждены.", "Bu daromad va summa uchun shartlar tasdiqlanmagan.", "Terms are unconfirmed for this income and amount.");
    if (quote.reason === "phase") return t("Для этого этапа условия не подтверждены.", "Bu bosqich uchun shartlar tasdiqlanmagan.", "Terms are unconfirmed for this stage.");
    if (quote.reason === "commercial-rate") return t("Уточните коммерческую ставку в разделе условий Asakabank Siz uchun.", "Asakabank Siz uchun bo‘limida tijorat stavkasini kiriting.", "Enter the confirmed commercial rate under Asakabank Siz uchun terms.");
    if (quote.reason === "rate") return t("Укажите ставку рефинансирования для расчёта.", "Hisoblash uchun qayta moliyalash stavkasini kiriting.", "Enter the refinancing rate to calculate.");
    return t("Проверьте введённые значения.", "Kiritilgan qiymatlarni tekshiring.", "Check the entered values.");
  };
  const customResult = calculateMortgage(number(manual.price), number(manual.down), number(manual.rate), number(manual.years));

  return (
    <div className="mt-7 space-y-5">
      <section className={panel}>
        <h2 className="text-xl font-semibold">{t("Подбор по условиям банков", "Bank shartlari bo‘yicha tanlash", "Compare bank terms")}</h2>
        <p className="mt-2 text-sm text-[#6c525d]">{t(
          "Условия для Ташкента. Укажите сумму, взнос и срок. Пороги рассчитываются по сумме кредита после вычета взноса.",
          "Toshkent uchun shartlar. Summa, to‘lov va muddatni kiriting. Chegaralar to‘lov ayirilgandan keyingi kreditga tegishli.",
          "Terms for Tashkent. Enter the amount, down payment and term. Thresholds use the loan after the down payment."
        )}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">{t("Тип объекта", "Obyekt turi", "Property type")}
            <select className={field} value={kind} onChange={(event) => changeKind(event.target.value as MortgageProgram["kind"])}>
              {(["housing", "parking", "commercial"] as const).map((item) => <option key={item} value={item}>{kindName(item)}</option>)}
            </select>
          </label>
          <label className="text-sm">{group === "nrg" ? t("Банк-партнёр", "Hamkor bank", "Partner bank") : t("Банк", "Bank", "Bank")}
            <select className={field} value={bank} onChange={(event) => { setBank(event.target.value); setSelected(""); }}>
              <option value="">{t("Все банки", "Barcha banklar", "All banks")}</option>
              {banks.map((item) => <option key={item} value={item}>{bankName(item)}</option>)}
            </select>
          </label>
          <label className="text-sm">{t("Что указать", "Nimani kiritish", "Amount type")}
            <select className={field} value={basis} onChange={(event) => changeBasis(event.target.value as "price" | "loan")}>
              <option value="price">{t("Стоимость объекта", "Obyekt qiymati", "Property price")}</option>
              <option value="loan">{t("Сумму кредита", "Kredit summasi", "Loan amount")}</option>
            </select>
          </label>
          <label className="text-sm">{basis === "price" ? t("Стоимость, сум", "Qiymat, so‘m", "Price, UZS") : t("Кредит, сум", "Kredit, so‘m", "Loan, UZS")}
            <input className={field} type="number" min="0" step="any" value={amount} placeholder="480000000" onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="text-sm">{t("Взнос ввести", "Boshlang‘ich to‘lov turi", "Down payment unit")}
            <select className={field} value={downUnit} onChange={(event) => changeDownUnit(event.target.value as "percent" | "amount")}>
              <option value="percent">%</option>
              <option value="amount">{t("В сумах", "So‘mda", "In UZS")}</option>
            </select>
          </label>
          <label className="text-sm">{downUnit === "percent" ? t("Первоначальный взнос, %", "Boshlang‘ich to‘lov, %", "Down payment, %") : t("Первоначальный взнос, сум", "Boshlang‘ich to‘lov, so‘m", "Down payment, UZS")}
            <input className={field} type="number" min="0" max={downUnit === "percent" ? 99.99 : undefined} step="any" value={downValue} onChange={(event) => setDownValue(event.target.value)} />
          </label>
          <label className="text-sm">{t("Срок, месяцев", "Muddat, oy", "Term, months")}
            <input className={field} type="number" min="1" max="360" step="1" value={months} onChange={(event) => setMonths(event.target.value)} />
          </label>
          <label className="text-sm">{t("Максимальная ставка, %", "Eng yuqori stavka, %", "Maximum rate, %")}
            <input className={field} type="number" min="0" step="0.01" value={maxRate} placeholder={t("Любая", "Har qanday", "Any")} onChange={(event) => setMaxRate(event.target.value)} />
          </label>
          {kind === "housing" && <label className="text-sm">{t("Этап", "Bosqich", "Stage")}
            <select className={field} value={phase} onChange={(event) => setPhase(event.target.value as MortgageInputs["phase"])}>
              <option value="construction">{t("До кадастра", "Kadastrgacha", "Before registration")}</option>
              <option value="registered">{t("После кадастра", "Kadastrdan keyin", "After registration")}</option>
            </select>
          </label>}
        </div>
        {hasNrg && <div className="mt-4">
          <div className="flex flex-wrap gap-2" aria-label={t("Группа программ", "Dasturlar guruhi", "Program group")}>
            {([
              ["all", t("Все программы", "Barcha dasturlar", "All programs")],
              ["banks", t("Банки", "Banklar", "Banks")],
              ["nrg", "NRG-BI"],
            ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={group === value}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${group === value ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#dfccd3] text-[#781e38]"}`}
              onClick={() => { setGroup(value); setBank(""); setSelected(""); }}>{label}</button>)}
          </div>
          {group === "nrg" && <p className="mt-2 text-sm text-[#6c525d]">{t(
            "Только первичный рынок объектов NRG-BI. Условия зависят от проекта и банка-партнёра.",
            "Faqat NRG-BI obyektlarining birlamchi bozori. Shartlar loyiha va hamkor bankka bog‘liq.",
            "Only primary-market NRG-BI properties. Terms depend on the development and partner bank."
          )}</p>}
        </div>}
        {kind === "housing" && <div className="mt-4 space-y-3 text-sm text-[#4b3540]">
          <label className="block">{t("Тип дохода", "Daromad turi", "Income type")}
            <select className={field} value={income} onChange={(event) => setIncome(event.target.value as NonNullable<MortgageInputs["income"]>)}>
              <option value="confirmed">{t("Подтверждённый доход", "Tasdiqlangan daromad", "Confirmed income")}</option>
              <option value="self-employed">{t("Самозанятый", "O‘zini o‘zi band qilgan", "Self-employed")}</option>
              <option value="unverified">{t("Без официального подтверждения", "Rasmiy tasdiqsiz", "Without official confirmation")}</option>
            </select>
          </label>
          {income === "self-employed" && <label className="flex items-center gap-2"><input type="checkbox" checked={coBorrower} onChange={(event) => setCoBorrower(event.target.checked)} />
            {t("Есть созаёмщик для Ipoteka-bank", "Ipoteka-bank uchun hamqarz oluvchi bor", "Co-borrower available for Ipoteka-bank")}</label>}
          {phase === "registered" && <details className="rounded-xl bg-[#faf3f6] p-3">
            <summary className="cursor-pointer font-semibold">{t("Ставки для рефинансирования", "Qayta moliyalash stavkalari", "Refinancing rates")}</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label>{t("Основная ставка ЦБ, %", "Markaziy bank asosiy stavkasi, %", "CBU policy rate, %")}
                <input className={field} type="number" min="0" step="0.01" value={cbuRate} onChange={(event) => setCbuRate(event.target.value)} />
              </label>
              <label>{t("Ставка рефинансируемой части OFB, %", "OFB qayta moliyalanadigan qism stavkasi, %", "OFB refinanced portion rate, %")}
                <input className={field} type="number" min="0" step="0.01" value={refinanceRate} placeholder={t("Уточните в банке", "Bankdan aniqlang", "Confirm with bank")} onChange={(event) => setRefinanceRate(event.target.value)} />
              </label>
            </div>
            <p className="mt-2 text-xs">{t("Ставка ЦБ 14% указана на 16.12.2026. Проверьте актуальное значение.", "14% stavka 16.12.2026 holatiga. Joriy qiymatni tekshiring.", "The 14% policy rate is as of 16 Dec 2026. Check the current value.")}{" "}
              <a className="underline" href="https://cbu.uz/ru/" target="_blank" rel="noreferrer">CBU</a></p>
          </details>}
          {phase === "registered" && <details className="rounded-xl bg-[#faf3f6] p-3">
            <summary className="cursor-pointer font-semibold">{t("Уточнённые условия Asakabank Siz uchun", "Asakabank Siz uchun aniqlashtirilgan shartlar", "Confirmed Asakabank Siz uchun terms")}</summary>
            <p className="mt-2">{t("Для кредита свыше 420 млн уточните в банке ставку и способ её применения.", "420 mln dan yuqori kredit uchun stavka va qo‘llanishini bankdan aniqlang.", "For loans above 420m, confirm the rate and how it applies with the bank.")}</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label>{t("Способ применения", "Qo‘llash usuli", "Pricing method")}
                <select className={field} value={sizPricing} onChange={(event) => setSizPricing(event.target.value as "" | "flat" | "split")}>
                  <option value="">{t("Не уточнено", "Aniqlanmagan", "Unconfirmed")}</option>
                  <option value="flat">{t("На весь кредит", "Butun kreditga", "Entire loan")}</option>
                  <option value="split">{t("На остаток сверх 420 млн", "420 mln dan ortiq qismga", "Excess over 420m")}</option>
                </select>
              </label>
              <label>{t("Подтверждённая ставка, %", "Tasdiqlangan stavka, %", "Confirmed rate, %")}
                <input className={field} type="number" min="0" step="0.01" value={sizRate} onChange={(event) => setSizRate(event.target.value)} />
              </label>
            </div>
          </details>}
        </div>}
        {initialCurrency === "USD" && initialPrice && <details className="mt-4 rounded-xl bg-[#faf3f6] p-3 text-sm" open={!hasAmount}>
          <summary className="cursor-pointer font-semibold">{t("Перевести цену из USD", "USD narxini o‘girish", "Convert USD price")}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label>USD<input className={field} type="number" min="0" value={usdPrice} onChange={(event) => setUsdPrice(event.target.value)} /></label>
            <label>{t("Курс UZS за 1 USD", "1 USD uchun so‘m kursi", "UZS per USD")}
              <input className={field} type="number" min="0" step="any" value={exchange} onChange={(event) => setExchange(event.target.value)} />
            </label>
          </div>
          <button type="button" className="mt-3 rounded-lg bg-[#781e38] px-3 py-2 text-white" disabled={!(number(usdPrice) > 0 && number(exchange) > 0)}
            onClick={() => { setBasis("price"); setAmount(String(Math.round(number(usdPrice) * number(exchange)))); }}>
            {t("Перевести в сумы", "So‘mga o‘girish", "Convert to UZS")}
          </button>
        </details>}
        {validInput && <p className="mt-4 rounded-xl bg-[#faf3f6] p-3 text-sm text-[#4b3540]">
          {t("Стоимость", "Qiymat", "Price")} {money(price)} · {t("взнос", "boshlang‘ich to‘lov", "down payment")} {money(price - loan)} ({pct(downPercent)}) · {t("кредит", "kredit", "loan")} {money(loan)}
        </p>}
        {hasAmount && !validInput && <p role="alert" className="mt-3 text-sm text-red-800">{t("Проверьте сумму, взнос и срок.", "Summa, to‘lov va muddatni tekshiring.", "Check the amount, down payment and term.")}</p>}
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t("Ипотечные программы", "Ipoteka dasturlari", "Mortgage programs")}</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={showUnavailable} onChange={(event) => setShowUnavailable(event.target.checked)} />
              {t("Показать неподходящие", "Mos kelmaydiganlarni ko‘rsatish", "Show ineligible programs")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={showArchived} onChange={(event) => { setShowArchived(event.target.checked); setBank(""); setSelected(""); }} />
              {t("Архивные сценарии", "Arxiv ssenariylari", "Archived scenarios")}</label>
          </div>
        </div>
        <p className="mt-2 text-xs text-[#6c525d]">{t("Дата обновления данных", "Ma’lumotlar yangilangan sana", "Data updated")}{" "}
          <time dateTime={settings.sheetDate}>{formatSheetDate(settings.sheetDate)}</time>. {t("Подтвердите доступность в банке.", "Mavjudligini bankdan tasdiqlang.", "Confirm availability with the bank.")}</p>
        {filtered.length === 0 && <p role="status" className="mt-4 text-sm">{t("Нет программ по заданным условиям. Измените фильтры или покажите неподходящие.", "Shartlarga mos dastur yo‘q. Filtrlarni o‘zgartiring.", "No matching programs. Adjust the filters or show ineligible programs.")}</p>}
        <div className="mt-4 space-y-5">
          {[false, true].map((isNrg) => {
            const groupEntries = filtered.filter(({ program }) => Boolean(program.nrg) === isNrg);
            if (!groupEntries.length) return null;
            return <section key={String(isNrg)} className={isNrg ? "rounded-2xl border border-[#dfccd3] bg-[#fff8fa] p-4" : ""}>
              <h3 className="mb-2 font-semibold text-[#781e38]">{isNrg ? "NRG-BI" : t("Программы банков", "Bank dasturlari", "Bank programs")}</h3>
              {isNrg && <p className="mb-3 text-sm text-[#6c525d]">{t(
                "Только первичный рынок объектов NRG-BI. Условия зависят от проекта и банка-партнёра.",
                "Faqat NRG-BI obyektlarining birlamchi bozori. Shartlar loyiha va hamkor bankka bog‘liq.",
                "Only primary-market NRG-BI properties. Terms depend on the development and partner bank."
              )}</p>}
              <div className="grid gap-3">
          {groupEntries.map(({ program, quote }) => {
            const tariff = findTariff(program, input);
            const preview = tariff ?? program.tariffs[0];
            const minimum = requiredDown(program, validInput ? loan : 0, income);
            return <article key={program.id} className={`rounded-xl border p-4 ${active?.program.id === program.id ? "border-[#781e38] bg-[#fffafb]" : "border-[#eadde1]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#28171e]">{bankName(program.bank)} · {productName(program)}</h3>
                  {program.businessOnly && <p className="text-xs text-[#6c525d]">{t("Для ИП и юридических лиц", "YTT va yuridik shaxslar uchun", "For sole proprietors and legal entities")}</p>}
                  {program.archived && <p className="text-xs text-amber-900">{program.archiveUntil
                    ? t(`Акция до ${program.archiveUntil} · срок истёк`, `${program.archiveUntil} gacha aksiya · muddati tugagan`, `Offer ended ${program.archiveUntil}`)
                    : t("Архивная сетка · подтвердите в банке", "Arxiv jadvali · bankdan tasdiqlang", "Archived rates · confirm with the bank")}</p>}
                  {program.userProvided && <p className="text-xs text-amber-900">{t("По вашим данным · банк, срок и этап уточните", "Sizning ma’lumotlaringiz · bank, muddat va bosqichni aniqlang", "Your supplied terms · confirm bank, term and stage")}</p>}
                  {!program.source && !program.archived && !program.userProvided && <p className="text-xs text-amber-900">{t("Из прежней таблицы · подтвердите в банке", "Avvalgi jadvaldan · bankdan tasdiqlang", "Previous tariff table · confirm with the bank")}</p>}
                  <p className="mt-1 text-xs text-[#6c525d]">{program.developer ? program.developer + " · " : ""}
                    {program.maxLoan !== null && <>{t("до", "gacha", "up to")} {money(program.maxLoan)} · </>}
                    {program.maxMonths !== null && <>{program.maxMonths} {t("мес.", "oy", "months")} · </>}
                    {t("взнос от", "to‘lov kamida", "down from")} {pct(minimum)}</p>
                </div>
                {quote?.status === "ok" && <div className="text-right"><p className="font-bold text-[#781e38]">{money(quote.payment)}</p>
                  <p className="text-xs text-[#6c525d]">{t("в месяц, ориентировочно", "oyiga, taxminan", "per month, estimate")}</p></div>}
              </div>
              {quote?.status === "ineligible" || quote?.status === "needs-rate"
                ? <p className="mt-2 text-sm text-amber-900">{reasonText(quote)}</p>
                : <p className="mt-2 text-sm text-[#4b3540]">{ruleText(preview[phase])}</p>}
              <button type="button" className="mt-3 text-sm font-semibold text-[#781e38] underline underline-offset-4"
                aria-expanded={active?.program.id === program.id} onClick={() => setSelected(program.id)}>
                {t("Подробные условия", "Batafsil shartlar", "Details")}
              </button>
              {active?.program.id === program.id && <div className="mt-3 space-y-2 border-t border-[#eadde1] pt-3 text-sm">
                {program.tariffs.filter((item, index, all) => !item.months || all.findIndex((x) => x.minDown === item.minDown && x.months === item.months) === index)
                  .map((item) => <div key={`${item.minDown}-${item.months ?? "any"}`} className="rounded-lg bg-[#faf3f6] p-2">
                    <strong>{t("Взнос от", "Boshlang‘ich to‘lov kamida", "Down from")} {pct(item.minDown)}{item.months ? ` · ${program.termBands ? t("до", "gacha", "up to") + " " : ""}${item.months} ${t("мес.", "oy", "months")}` : ""}</strong>
                    {program.userProvided ? <p>{t("Ориентир для взноса 30%. Для промежуточных взносов условия уточняйте.", "30% to‘lov uchun mo‘ljal. Oraliq to‘lovlarni aniqlang.", "Indicative rate for 30% down. Confirm terms for intermediate amounts.")} {ruleText(item.construction)}</p> : <>
                      <p>{t("До кадастра", "Kadastrgacha", "Before registration")}: {ruleText(item.construction)}</p>
                      <p>{t("После кадастра", "Kadastrdan keyin", "After registration")}: {ruleText(item.registered)}</p>
                    </>}
                    {item.maxLoan && <p>{t("Лимит", "Limit", "Limit")}: {money(item.maxLoan)}</p>}
                  </div>)}
                {program.source && <a href={program.source} target="_blank" rel="noreferrer" className="inline-block text-[#781e38] underline">
                  {t("Источник условий", "Shartlar manbasi", "Source of terms")}</a>}
                {!program.source && !program.userProvided && <p className="text-[#6c525d]">{t("Ранее внесённая таблица. Уточните тариф у банка.", "Avval kiritilgan jadval. Tarifni bankdan aniqlang.", "Previously entered tariff table. Confirm terms with the bank.")}</p>}
                {quote?.status === "ok" && <div className="space-y-1">
                  {quote.parts.map((part, index) => <p key={index}>{t("Часть кредита", "Kredit qismi", "Loan portion")} {money(part.amount)} · {pct(part.rate)} · {part.months} {t("мес.", "oy", "mo.")} · {money(part.payment)} / {t("мес.", "oy", "mo.")}</p>)}
                  <p>{t("Проценты за срок", "Muddatdagi foizlar", "Total interest")}: {money(quote.interest)}</p>
                </div>}
              </div>}
            </article>;
          })}
              </div>
            </section>;
          })}
        </div>
        {active?.quote?.status === "ok" && schedule.length > 0 && <details className="mt-4">
          <summary className="cursor-pointer font-semibold text-[#781e38]">{t("График платежей", "To‘lov jadvali", "Payment schedule")} · {bankName(active.program.bank)}</summary>
          <div className="mt-3 max-h-80 overflow-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="sticky top-0 bg-[#faf3f6]"><tr>{[
                t("Месяц", "Oy", "Month"), t("Платёж", "To‘lov", "Payment"), t("Долг", "Qarz", "Principal"),
                t("Проценты", "Foizlar", "Interest"), t("Остаток", "Qoldiq", "Balance"),
              ].map((label) => <th key={label} className="p-2">{label}</th>)}</tr></thead>
              <tbody>{schedule.map((row) => <tr key={row.month} className="border-b border-[#eadde1]">
                <td className="p-2">{row.month}</td><td className="p-2">{fmt(row.payment)}</td><td className="p-2">{fmt(row.principal)}</td>
                <td className="p-2">{fmt(row.interest)}</td><td className="p-2">{fmt(row.balance)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>}
        <p className="mt-4 text-xs leading-relaxed text-[#6c525d]">{t(
          "Расчёт предварительный, аннуитетный. Для частей кредита платежи суммируются. Льготный период, комиссии, страховка и изменение ставок не учтены. Действующий график и условия определяет банк.",
          "Hisob dastlabki, annuitet usulida. Kredit qismlarining to‘lovlari qo‘shiladi. Imtiyozli davr, komissiya, sug‘urta va stavka o‘zgarishi hisobga olinmagan. Yakuniy shartlarni bank belgilaydi.",
          "Estimates use annuity payments, summed across loan portions. Grace periods, fees, insurance and future rate changes are excluded. The bank determines the final terms."
        )}</p>
        <Link href="/catalog?category=sale" className="mt-4 inline-flex rounded-xl bg-[#781e38] px-4 py-2 text-sm font-semibold text-white">
          {t("Подобрать жильё", "Uy tanlash", "Browse properties")}
        </Link>
      </section>

      <details className={panel}>
        <summary className="cursor-pointer font-semibold">{t("Рассчитать по своим условиям", "O‘z shartlarim bo‘yicha hisoblash", "Calculate custom terms")}</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">{t("Валюта", "Valyuta", "Currency")}
            <select className={field} value={manualCurrency} onChange={(event) => setManualCurrency(event.target.value as "USD" | "UZS")}>
              <option>UZS</option><option>USD</option>
            </select>
          </label>
          {([
            ["price", t("Стоимость", "Qiymat", "Price")], ["down", t("Взнос", "Boshlang‘ich to‘lov", "Down payment")],
            ["rate", t("Годовая ставка, %", "Yillik stavka, %", "Annual rate, %")], ["years", t("Срок, лет", "Muddat, yil", "Term, years")],
          ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}
            <input className={field} type="number" min="0" step={key === "years" ? "1" : "any"} value={manual[key]}
              onChange={(event) => setManual((current) => ({ ...current, [key]: event.target.value }))} />
          </label>)}
        </div>
        {customResult && <p className="mt-4 font-semibold">{t("В месяц", "Oyiga", "Per month")} {fmt(customResult.payment, 2)} {manualCurrency}</p>}
      </details>
    </div>
  );
}
