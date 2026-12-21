"use client";

import Link from "next/link";
import { useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { calculateMortgage } from "./calculation";
import { downloadMortgageCsv, downloadMortgagePdf, type MortgageReport, type ReportLabels } from "./download-report";
import { type MortgageProgram, type RateRule } from "./programs";
import { formatSheetDate, type MortgageSettings } from "./program-settings";
import { loanAmount, minimumDeposit, loanCosts, stale, findTariff, paymentSchedule, quoteMortgage, requiredDown, type MortgageInputs, type MortgageQuote } from "./mortgage-rules";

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
  const locale = language === "EN" ? "en-US" : "ru-RU";
  const fmt = (value: number, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits });
  const money = (value: number) => fmt(value) + " " + t("сум", "so‘m", "UZS");
  const pct = (value: number) => fmt(value, 2) + "%";
  const yearsLabel = (years: number) => {
    const last = years % 10, lastTwo = years % 100;
    const ru = last === 1 && lastTwo !== 11 ? "год" : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "года" : "лет";
    return years + " " + t(ru, "yil", years === 1 ? "year" : "years");
  };
  const [kind, setKind] = useState<MortgageProgram["kind"]>("housing");
  const [bank, setBank] = useState("");
  const [group, setGroup] = useState<"all" | "nrg">("all");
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
  const [showUnavailable, setShowUnavailable] = useState(true);
  const [selected, setSelected] = useState("");
  const [expanded, setExpanded] = useState("");
  const [manualRates, setManualRates] = useState<Map<string, string>>(() => new Map());
  const [downloadStatus, setDownloadStatus] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [usdPrice, setUsdPrice] = useState(initialCurrency === "USD" ? initialPrice : "");
  const [exchange, setExchange] = useState("");
  const [manualCurrency, setManualCurrency] = useState<"USD" | "UZS">(initialCurrency);
  const [manual, setManual] = useState({ price: initialPrice, down: "", rate: "", years: "20" });

  const [market,setMarket] = useState("");
  const [order,setOrder] = useState("payment");
  const amountNumber = number(amount);
  const downNumber = number(downValue);
  const downPercent = downUnit === "percent" ? downNumber :
    basis === "price" ? downNumber / amountNumber * 100 : downNumber / (amountNumber + downNumber) * 100;
  const price = basis === "price" ? amountNumber :
    downPercent < 100 ? amountNumber / (1 - downPercent / 100) : NaN;
  const loan = loanAmount(price, downPercent);
  const input: MortgageInputs = {
    price, downPercent, months: number(months), phase, coBorrower, income,
    cbuRate: number(cbuRate), refinanceRate: refinanceRate.trim() ? number(refinanceRate) : null,
    sizPricing: sizPricing || undefined, sizRate: sizRate.trim() ? number(sizRate) : null,
  };
  const hasAmount = Number.isFinite(amountNumber) && amountNumber > 0;
  const validInput = hasAmount && Number.isFinite(price) && price > 0 &&
    Number.isFinite(downPercent) && downPercent >= 0 && downPercent < 100 &&
    Number.isInteger(input.months) && input.months > 0 && input.months <= 360;
  const today = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const availablePrograms = settings.programs.filter((program) => !program.hidden && program.kind === kind &&
    (kind !== "housing" || !market || (program.market ?? (program.nrg ? "primary" : "")) === market || program.market === "both") &&
    (showArchived || (!program.archived && (!program.validUntil || program.validUntil >= today))));
  const hasNrg = availablePrograms.some((program) => program.nrg);
  const kindPrograms = availablePrograms.filter((program) => group !== "nrg" || program.nrg);
  const banks = [...new Set(availablePrograms.map((program) => program.bank))].sort((a, b) => a.localeCompare(b, locale));
  const needsReview = (p: MortgageProgram) => p.id === "ipoteka-maqul" && !p.checkedAt;
  const entries = kindPrograms.filter((program) => !bank || program.bank === bank).map((program) => ({
    program, quote: validInput ? quoteMortgage(program, input) : null,
  }));
  const rateCeiling = maxRate.trim() ? number(maxRate) : null;
  const filtered = entries.filter(({ quote }) => {
    if (quote && quote.status === "ineligible" && !showUnavailable) return false;
    if (rateCeiling !== null && validInput && (!quote || quote.status !== "ok" || quote.maxRate > rateCeiling)) return false;
    return true;
  }).map(({program,quote}) => {
    const costs = quote?.status === "ok" ? loanCosts(program,quote) : null;
    const deposit = costs ? minimumDeposit(program,input) : undefined;
    const incomeKnown = income !== "self-employed" || program.selfEmployedMinDown !== undefined ||
      program.incomeTypes?.includes("self-employed") || program.incomeRules || program.tariffs.some(t=>t.incomeTypes?.includes("self-employed"));
    const ranked = !!incomeKnown && quote?.status === "ok" && !needsReview(program) && !program.archived &&
      !program.userProvided && (!program.validUntil || program.validUntil >= today);
    const score = !ranked ? Infinity : order === "deposit" ? deposit ?? Infinity :
      order === "cost" ? costs?.overpayment ?? Infinity : quote.payment;
    return {program,quote,costs,deposit,ranked,score};
  }).sort((a,b) => Number(b.ranked)-Number(a.ranked) ||
    (order === "cost" ? Number(!!b.costs?.complete)-Number(!!a.costs?.complete) : 0) || a.score-b.score);
  const matches = filtered.filter(row=>row.ranked);
  const active = filtered.find(({ program }) => program.id === selected) ?? filtered.find(row=>row.ranked) ?? filtered.find(row=>!needsReview(row.program));
  const manualRate = active ? manualRates.get(active.program.id) : undefined;
  const rateNumber = manualRate === undefined ? NaN : number(manualRate);
  const validManualRate = Number.isFinite(rateNumber) && rateNumber >= 0 && rateNumber <= 100;
  const effectiveQuote = !active || !validInput ? null : manualRate === undefined ? active.quote :
    !validManualRate ? null : quoteMortgage({
      ...active.program, selfEmployedRate: undefined,
      tariffs: active.program.tariffs.map((tariff) => ({
        ...tariff, construction: { base: rateNumber }, registered: { base: rateNumber },
      })),
    }, input);
  const schedule = effectiveQuote?.status === "ok" ? paymentSchedule(effectiveQuote.parts, input.months) : [];
  function setActiveRate(value: string | undefined) {
    if (!active) return;
    const id = active.program.id;
    setManualRates((previous) => {
      const next = new Map(previous);
      if (value === undefined) next.delete(id); else next.set(id, value);
      return next;
    });
    setDownloadStatus("");
  }
  const reportLabels: ReportLabels = {
    title: t("Расчёт ипотеки и график платежей", "Ipoteka hisobi va to‘lov jadvali", "Mortgage calculation and payment schedule"),
    price: t("Стоимость", "Qiymat", "Price"), down: t("Первоначальный взнос", "Boshlang‘ich to‘lov", "Down payment"),
    loan: t("Кредит", "Kredit", "Loan"), term: t("Срок", "Muddat", "Term"), months: t("мес.", "oy", "months"),
    rate: t("Ставка", "Stavka", "Rate"), automatic: t("По условиям банка", "Bank shartlari bo‘yicha", "Bank terms"),
    manual: t("Ручная ставка", "Qo‘lda kiritilgan stavka", "Manual rate"),
    payment: t("Первый платёж в месяц", "Birinchi oylik to‘lov", "First monthly payment"),
    interestTotal: t("Проценты за срок", "Muddatdagi foizlar", "Total interest"),
    columns: [t("Месяц", "Oy", "Month"), t("Платёж", "To‘lov", "Payment"), t("Долг", "Asosiy qarz", "Principal"), t("Проценты", "Foizlar", "Interest"), t("Остаток", "Qoldiq", "Balance")],
    source: t("Источник", "Manba", "Source"), page: t("Страница", "Sahifa", "Page"),
    disclaimer: t("Расчёт предварительный. Комиссии, страховка и льготный период не учтены. Условия подтверждает банк.",
      "Hisob dastlabki. Komissiya, sug‘urta va imtiyozli davr hisobga olinmagan. Shartlarni bank tasdiqlaydi.",
      "Estimate only. Fees, insurance and grace periods are excluded. Confirm terms with the bank."),
  };
  function makeReport(): MortgageReport | null {
    return active && effectiveQuote?.status === "ok" && schedule.length ? {
      program: active.program, input, quote: effectiveQuote, schedule, manual: manualRate !== undefined, labels: reportLabels, locale,
    } : null;
  }
  async function savePdf() {
    const report = makeReport();
    if (!report) return;
    setPdfBusy(true); setDownloadStatus("");
    try { await downloadMortgagePdf(report); }
    catch { setDownloadStatus(t("Не удалось создать PDF. Попробуйте CSV.", "PDF yaratilmadi. CSV ni sinang.", "Could not create PDF. Try CSV.")); }
    finally { setPdfBusy(false); }
  }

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
      <section className={panel} aria-labelledby="mortgage-input-title">
        <p className="text-xs font-bold uppercase tracking-widest text-[#781e38]">A.G.A. Estate</p>
        <h2 id="mortgage-input-title" className="mt-2 text-2xl font-semibold">{t("Быстрый расчёт", "Tezkor hisob", "Quick calculation")}</h2>
        <p className="mt-1 text-sm text-[#6c525d]">{t(
          "Введите стоимость, взнос и срок. Мы подберём ставки банков и покажем примерный платёж в Ташкенте.",
          "Qiymat, boshlang‘ich to‘lov va muddatni kiriting. Toshkent uchun bank stavkalari va taxminiy to‘lovni ko‘rsatamiz.",
          "Enter the price, down payment and term to compare bank rates and estimated payments in Tashkent."
        )}</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold">{basis === "price" ? t("Стоимость объекта, сум", "Obyekt qiymati, so‘m", "Property price, UZS") : t("Сумма кредита, сум", "Kredit summasi, so‘m", "Loan amount, UZS")}
            <input className={field} type="number" min="0" step="any" value={amount} placeholder="480000000" onChange={(event) => setAmount(event.target.value)} />
            <span className="mt-1 block text-xs font-normal text-[#6c525d]">{t("Например, 480 млн сум", "Masalan, 480 mln so‘m", "For example, UZS 480 million")}</span>
          </label>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="mortgage-down" className="text-sm font-semibold">{t("Первоначальный взнос", "Boshlang‘ich to‘lov", "Down payment")}</label>
              <div className="flex rounded-lg border border-[#dfccd3] p-0.5">
                {(["percent", "amount"] as const).map(unit => <button type="button" key={unit} aria-pressed={downUnit === unit}
                  className={"rounded-md px-2 py-1 text-xs font-semibold " + (downUnit === unit ? "bg-[#781e38] text-white" : "text-[#781e38]")}
                  onClick={() => changeDownUnit(unit)}>{unit === "percent" ? "%" : t("сум", "so‘m", "UZS")}</button>)}
              </div>
            </div>
            <input id="mortgage-down" className={field} type="number" min="0" max={downUnit === "percent" ? 99.99 : undefined} step="any" value={downValue} onChange={(event) => setDownValue(event.target.value)} />
            <span className="mt-1 block text-xs text-[#6c525d]">{validInput ? money(price - loan) + " · " + pct(downPercent) : t("Доля собственных средств", "O‘z mablag‘ingiz ulushi", "Your contribution")}</span>
          </div>
          <label className="text-sm font-semibold">{t("Срок кредита", "Kredit muddati", "Loan term")}
            <select className={field} value={months} onChange={(event) => setMonths(event.target.value)}>
              {[...new Set(["12", "24", "36", "60", "84", "120", "144", "180", "240", "300", "360", months])].sort((a,b) => Number(a)-Number(b)).map(m =>
                <option key={m} value={m}>{Number(m) >= 12 && Number(m) % 12 === 0 ? yearsLabel(Number(m) / 12) : m + " " + t("мес.", "oy", "months")}</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-[#6c525d]">{t("Срок влияет на платёж", "Muddat to‘lovga ta’sir qiladi", "Term affects the payment")}</span>
          </label>
        </div>
        {initialCurrency === "USD" && initialPrice && <details className="mt-4 rounded-xl bg-[#faf3f6] p-3 text-sm" open={!hasAmount}>
          <summary className="cursor-pointer font-semibold">{t("Перевести цену из USD", "USD narxini o‘girish", "Convert USD price")}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label>USD<input className={field} type="number" min="0" value={usdPrice} onChange={(event) => setUsdPrice(event.target.value)} /></label>
            <label>{t("Курс UZS за 1 USD", "1 USD uchun so‘m kursi", "UZS per USD")}
              <input className={field} type="number" min="0" step="any" value={exchange} onChange={(event) => setExchange(event.target.value)} /></label>
          </div>
          <button type="button" className="mt-3 rounded-lg bg-[#781e38] px-3 py-2 text-white" disabled={!(number(usdPrice) > 0 && number(exchange) > 0)}
            onClick={() => { setBasis("price"); setAmount(String(Math.round(number(usdPrice) * number(exchange)))); }}>
            {t("Перевести в сумы", "So‘mga o‘girish", "Convert to UZS")}</button>
        </details>}
        <details className="mt-5 rounded-xl border border-[#eadde1] p-3">
          <summary className="cursor-pointer text-sm font-semibold text-[#781e38]">{t("Дополнительные параметры и фильтры", "Qo‘shimcha parametrlar va filtrlar", "Additional settings and filters")}</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm">{t("Тип объекта", "Obyekt turi", "Property type")}
              <select className={field} value={kind} onChange={(event) => changeKind(event.target.value as MortgageProgram["kind"])}>
                {(["housing", "parking", "commercial"] as const).map(item => <option key={item} value={item}>{kindName(item)}</option>)}
              </select></label>
            <label className="text-sm">{t("Банк", "Bank", "Bank")}
              <select className={field} value={bank} onChange={(event) => { setBank(event.target.value); setGroup("all"); setSelected(""); setDownloadStatus(""); }}>
                <option value="">{t("Все банки", "Barcha banklar", "All banks")}</option>
                {banks.map(item => <option key={item} value={item}>{bankName(item)}</option>)}
              </select></label>
            <label className="text-sm">{t("Что указать", "Nimani kiritish", "Amount type")}
              <select className={field} value={basis} onChange={(event) => changeBasis(event.target.value as "price" | "loan")}>
                <option value="price">{t("Стоимость объекта", "Obyekt qiymati", "Property price")}</option>
                <option value="loan">{t("Сумму кредита", "Kredit summasi", "Loan amount")}</option>
              </select></label>
            <label className="text-sm">{t("Максимальная ставка, %", "Eng yuqori stavka, %", "Maximum rate, %")}
              <input className={field} type="number" min="0" step="0.01" value={maxRate} placeholder={t("Любая", "Har qanday", "Any")} onChange={(event) => setMaxRate(event.target.value)} /></label>
            {kind === "housing" && <>
              <label className="text-sm">{t("Этап объекта", "Obyekt bosqichi", "Registration stage")}
                <select className={field} value={phase} onChange={(event) => setPhase(event.target.value as MortgageInputs["phase"])}>
                  <option value="construction">{t("До кадастра", "Kadastrgacha", "Before registration")}</option>
                  <option value="registered">{t("После кадастра", "Kadastrdan keyin", "After registration")}</option>
                </select></label>
              <label className="text-sm">{t("Тип дохода", "Daromad turi", "Income type")}
                <select className={field} value={income} onChange={(event) => setIncome(event.target.value as NonNullable<MortgageInputs["income"]>)}>
                  <option value="confirmed">{t("Подтверждённый доход", "Tasdiqlangan daromad", "Confirmed income")}</option>
                  <option value="self-employed">{t("Самозанятый", "O‘zini o‘zi band qilgan", "Self-employed")}</option>
                  <option value="unverified">{t("Без официального подтверждения", "Rasmiy tasdiqsiz", "Without official confirmation")}</option>
                </select></label>
              {income === "self-employed" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={coBorrower} onChange={(event) => setCoBorrower(event.target.checked)} />
                {t("Есть созаёмщик для Ipoteka-bank", "Ipoteka-bank uchun hamqarz oluvchi bor", "Co-borrower available for Ipoteka-bank")}</label>}
            </>}
          </div>
          {kind === "housing" && phase === "registered" && <>
            <details className="mt-3 rounded-xl bg-[#faf3f6] p-3 text-sm">
              <summary className="cursor-pointer font-semibold">{t("Ставки для рефинансирования", "Qayta moliyalash stavkalari", "Refinancing rates")}</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <label>{t("Основная ставка ЦБ, %", "Markaziy bank asosiy stavkasi, %", "CBU policy rate, %")}
                  <input className={field} type="number" min="0" step="0.01" value={cbuRate} onChange={(event) => setCbuRate(event.target.value)} /></label>
                <label>{t("Ставка рефинансируемой части OFB, %", "OFB qayta moliyalanadigan qism stavkasi, %", "OFB refinanced portion rate, %")}
                  <input className={field} type="number" min="0" step="0.01" value={refinanceRate} placeholder={t("Уточните в банке", "Bankdan aniqlang", "Confirm with bank")} onChange={(event) => setRefinanceRate(event.target.value)} /></label>
              </div>
              <p className="mt-2 text-xs">{t("Ставка ЦБ 14% указана на 16.12.2026. Проверьте актуальное значение.", "14% stavka 16.12.2026 holatiga. Joriy qiymatni tekshiring.", "The 14% policy rate is as of 16 Dec 2026. Check the current value.")}{" "}
                <a className="underline" href="https://cbu.uz/ru/" target="_blank" rel="noreferrer">CBU</a></p>
            </details>
            <details className="mt-3 rounded-xl bg-[#faf3f6] p-3 text-sm">
              <summary className="cursor-pointer font-semibold">{t("Уточнённые условия Asakabank Siz uchun", "Asakabank Siz uchun aniqlashtirilgan shartlar", "Confirmed Asakabank Siz uchun terms")}</summary>
              <p className="mt-2">{t("Для кредита свыше 420 млн уточните в банке ставку и способ её применения.", "420 mln dan yuqori kredit uchun stavka va qo‘llanishini bankdan aniqlang.", "For loans above 420m, confirm the rate and how it applies with the bank.")}</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <label>{t("Способ применения", "Qo‘llash usuli", "Pricing method")}
                  <select className={field} value={sizPricing} onChange={(event) => setSizPricing(event.target.value as "" | "flat" | "split")}>
                    <option value="">{t("Не уточнено", "Aniqlanmagan", "Unconfirmed")}</option>
                    <option value="flat">{t("На весь кредит", "Butun kreditga", "Entire loan")}</option>
                    <option value="split">{t("На остаток сверх 420 млн", "420 mln dan ortiq qismga", "Excess over 420m")}</option>
                  </select></label>
                <label>{t("Подтверждённая ставка, %", "Tasdiqlangan stavka, %", "Confirmed rate, %")}
                  <input className={field} type="number" min="0" step="0.01" value={sizRate} onChange={(event) => setSizRate(event.target.value)} /></label>
              </div>
            </details>
          </>}
        </details>
        {validInput && <div className="mt-5 grid gap-2 rounded-xl bg-[#faf3f6] p-3 text-sm sm:grid-cols-3" aria-live="polite">
          {[[t("Стоимость", "Qiymat", "Price"), money(price)], [t("Ваш взнос", "Sizning to‘lovingiz", "Your down payment"), money(price - loan) + " · " + pct(downPercent)], [t("Сумма кредита", "Kredit summasi", "Loan amount"), money(loan)]].map(([label, value]) =>
            <div key={label}><span className="block text-xs text-[#6c525d]">{label}</span><strong className="text-[#4b3540]">{value}</strong></div>)}
        </div>}
        {!hasAmount && <button type="button" className="mt-4 text-sm font-semibold text-[#781e38] underline underline-offset-4"
          onClick={() => { setBasis("price"); setAmount("480000000"); setDownUnit("percent"); setDownValue("30"); setMonths("240"); }}>
          {t("Заполнить пример: 480 млн, взнос 30%, 20 лет", "Misolni to‘ldirish: 480 mln, 30%, 20 yil", "Try an example: 480m, 30% down, 20 years")}
        </button>}
        {hasAmount && !validInput && <p role="alert" className="mt-3 text-sm text-red-800">{t("Проверьте сумму, взнос и срок.", "Summa, to‘lov va muddatni tekshiring.", "Check the amount, down payment and term.")}</p>}
      </section>
      <section id="compare" className={panel+" scroll-mt-48"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t("Предложения по банкам", "Banklar takliflari", "Offers by bank")}</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={showUnavailable} onChange={(event) => setShowUnavailable(event.target.checked)} />
              {t("Показать неподходящие", "Mos kelmaydiganlarni ko‘rsatish", "Show ineligible programs")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={showArchived} onChange={(event) => { setShowArchived(event.target.checked); setBank(""); setSelected(""); }} />
              {t("Архивные сценарии", "Arxiv ssenariylari", "Archived scenarios")}</label>
          </div>
        </div>
        <div className="my-4 grid gap-3 sm:grid-cols-2">
          {kind==="housing" && <label>{t("Рынок","Bozor","Market")}
            <select className={field} value={market} onChange={e=>{setMarket(e.target.value);if(e.target.value==="secondary")setPhase("registered");setGroup("all");setBank("");setSelected("")}}>
              <option value="">{t("Все, включая неуточнённые","Barchasi","All, including unspecified")}</option>
              <option value="primary">{t("Первичный","Birlamchi","Primary")}</option>
              <option value="secondary">{t("Вторичный","Ikkilamchi","Secondary")}</option>
            </select></label>}
          <label>{t("Сначала минимальный показатель","Eng kam qiymat avval","Lowest first")}
            <select className={field} value={order} onChange={e=>{setOrder(e.target.value);setSelected("")}}>
              <option value="payment">{t("Первый платёж","Birinchi to‘lov","First payment")}</option>
              <option value="cost">{t("Переплата","Ortiqcha to‘lov","Overpayment")}</option>
              <option value="deposit">{t("Первоначальный взнос","Boshlang‘ich to‘lov","Down payment")}</option>
            </select></label>
          {initialCurrency !== "USD" && <label>UZS / USD<input type="number" min="0" className={field} value={exchange} onChange={e=>setExchange(e.target.value)}/></label>}
        </div>
        <p className="text-sm">{t("Расчёт предварительный. Лимиты зависят от региона. Неизвестные расходы не включены. При сортировке по переплате сначала показаны полные расчёты.","Hisob taxminiy. Limit hududga bog‘liq. Noma’lum xarajatlar kiritilmagan. Ortiqcha to‘lov bo‘yicha avval to‘liq hisoblar.","Estimates only. Regional limits apply. Unknown costs excluded. Overpayment sorting prioritizes complete estimates.")}</p>
        {validInput && matches.length === 0 && <p role="status" className="my-3 text-amber-900">{t("Нет предложений для автоматического подбора. Измените условия или проверьте примеры ниже.","Mos taklif topilmadi. Shartlarni o‘zgartiring yoki quyidagi misollarni tekshiring.","No automatic matches. Adjust your inputs or check the examples below.")}</p>}
        {validInput && matches.length > 0 && <ol className="mt-4 divide-y divide-[#dfccd3] rounded-xl bg-[#faf3f6] px-4">
          {matches.map(({program,quote,costs,deposit})=>
            <li key={program.id}><a className="block py-3 text-sm" href={"#offer-"+program.id} onClick={()=>setSelected(program.id)}>
              <strong className="text-[#781e38]">{bankName(program.bank)} · {productName(program)}</strong>
              {stale(program.checkedAt,today) && <span> · {t("Уточнить условия","Aniqlashtiring","Verify terms")}</span>}
              {program.sponsored && <span> · {t("Реклама","Reklama","Ad")}</span>}
              <div>{money(quote!.payment)} / {t("мес.","oy","mo")} · {t("Переплата","Ortiqcha to‘lov","Overpayment")} {costs?.complete?"":"≥ "}{money(costs!.overpayment)}
              {deposit !== undefined && <> · {t("Взнос от","Badal","Min. down")} {money(deposit)}</>}</div>
            </a></li>)}
        </ol>}
        <p className="mt-2 text-xs text-[#6c525d]">{t("Дата обновления данных", "Ma’lumotlar yangilangan sana", "Data updated")}{" "}
          <time dateTime={settings.sheetDate}>{formatSheetDate(settings.sheetDate)}</time>. {t("Подтвердите доступность в банке.", "Mavjudligini bankdan tasdiqlang.", "Confirm availability with the bank.")}</p>
        <div className="mt-4 flex flex-wrap gap-2" aria-label={t("Группа программ", "Dasturlar guruhi", "Program group")}>
          {([
            ["all", t("Все предложения", "Barcha takliflar", "All offers")],
            ...(hasNrg ? [["nrg", "NRG-BI"] as const] : []),
          ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={group === value}
            className={"rounded-full border px-4 py-2 text-sm font-semibold " + (group === value ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#dfccd3] text-[#781e38]")}
            onClick={() => { setGroup(value); setBank(""); setSelected(""); setExpanded(""); setDownloadStatus(""); }}>{label}</button>)}
        </div>
        {group === "nrg" && <p className="mt-2 text-sm text-[#6c525d]">{t(
          "Предложения для первичного рынка NRG-BI. Условия зависят от проекта и банка.",
          "NRG-BI birlamchi bozori uchun takliflar. Shartlar loyiha va bankka bog‘liq.",
          "Offers for NRG-BI primary-market properties. Terms depend on the project and bank."
        )}</p>}
        {!hasAmount && <p className="mt-3 text-sm text-[#6c525d]">{t(
          "Введите стоимость выше, чтобы увидеть платежи и сравнить подходящие программы.",
          "To‘lovlar va mos dasturlarni ko‘rish uchun yuqorida qiymatni kiriting.",
          "Enter a price above to see payments and compare matching programs."
        )}</p>}
        {filtered.length === 0 && <p role="status" className="mt-4 text-sm">{t("Нет программ по заданным условиям. Измените фильтры или покажите неподходящие.", "Shartlarga mos dastur yo‘q. Filtrlarni o‘zgartiring.", "No matching programs. Adjust the filters or show ineligible programs.")}</p>}
        <div className="mt-4 space-y-5">
          {[...new Set(filtered.map(row=>row.program.bank))].map(name => ({ key: name, entries: filtered.filter(({ program }) => program.bank === name) }))
          .map(({ key, entries: groupEntries }) => {
            if (!groupEntries.length) return null;
            const best = groupEntries.filter(row=>row.ranked).sort((a,b)=>a.quote!.payment-b.quote!.payment)[0]?.quote;
            return <details key={key} open={validInput ? key === active?.program.bank : key === (banks.includes("OFB") ? "OFB" : banks[0])}
              className="rounded-2xl border border-[#eadde1] bg-[#fcf8f9] p-3 sm:p-4">
              <summary className="cursor-pointer list-none rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#781e38]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-[#781e38]">{bankName(key)} <span aria-hidden="true">⌄</span></h3>
                  <span className="rounded-full bg-[#f1e5e9] px-3 py-1 text-xs text-[#6c525d]">{t("Предложений", "Takliflar", "Offers")}: {groupEntries.length}</span>
                </div>
                {best?.status === "ok" && <p className="mt-1 text-sm font-semibold text-[#4b3540]">
                  {t("От", "Dan", "From")} {money(best.payment)} / {t("мес.", "oy", "month")}</p>}
                {validInput && !best && <p className="mt-1 text-xs text-amber-900">{t("Проверьте условия для выбранных параметров", "Tanlangan parametrlar uchun shartlarni tekshiring", "Check terms for the selected inputs")}</p>}
              </summary>
              <div className="mt-3 grid gap-3">
          {groupEntries.map(({ program, quote, costs, deposit }) => {
            const tariff = findTariff(program, input);
            const preview = tariff ?? program.tariffs[0];
            const minimum = deposit !== undefined ? deposit / price * 100 : requiredDown(program, validInput ? loan : 0, income);
            const limit = Math.min(program.maxLoan ?? Infinity, tariff?.maxLoan ?? Infinity);
            return <article key={program.id} className={`rounded-xl border bg-white p-4 ${validInput && active?.program.id === program.id ? "border-[#781e38]" : "border-[#eadde1]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#28171e]">{productName(program)}</h3>
                  {program.nrg && <span className="mt-1 inline-block rounded-full bg-[#f1e5e9] px-2 py-0.5 text-xs text-[#781e38]">NRG-BI{program.developer && program.developer !== "NRG-BI" ? " · " + program.developer : ""}</span>}
                  {program.businessOnly && <p className="text-xs text-[#6c525d]">{t("Для ИП и юридических лиц", "YTT va yuridik shaxslar uchun", "For sole proprietors and legal entities")}</p>}
                  {program.validUntil && <p className="text-xs text-amber-900">{t("Акция до", "Aksiya muddati", "Offer until")} {formatSheetDate(program.validUntil)}</p>}
                  {program.archived && <p className="text-xs text-amber-900">{program.archiveUntil
                    ? t(`Акция до ${program.archiveUntil} · срок истёк`, `${program.archiveUntil} gacha aksiya · muddati tugagan`, `Offer ended ${program.archiveUntil}`)
                    : t("Архивная сетка · подтвердите в банке", "Arxiv jadvali · bankdan tasdiqlang", "Archived rates · confirm with the bank")}</p>}
                  {program.userProvided && <p className="text-xs text-amber-900">{t("По вашим данным · банк, срок и этап уточните", "Sizning ma’lumotlaringiz · bank, muddat va bosqichni aniqlang", "Your supplied terms · confirm bank, term and stage")}</p>}
                  {!program.source && !program.archived && !program.userProvided && <p className="text-xs text-amber-900">{t("Из прежней таблицы · подтвердите в банке", "Avvalgi jadvaldan · bankdan tasdiqlang", "Previous tariff table · confirm with the bank")}</p>}
                  <p className="mt-1 text-xs text-[#6c525d]">{program.developer ? program.developer + " · " : ""}
                    {Number.isFinite(limit) && <>{t("до", "gacha", "up to")} {money(limit)} · </>}
                    {program.maxMonths !== null && <>{program.maxMonths} {t("мес.", "oy", "months")} · </>}
                    {t("взнос от", "to‘lov kamida", "down from")} {pct(minimum)}</p>
                </div>
                {quote?.status === "ok" && <div className="text-right"><p className="font-bold text-[#781e38]">{money(quote.payment)}</p>
                  <p className="text-xs text-[#6c525d]">{t("в месяц, ориентировочно", "oyiga, taxminan", "per month, estimate")}</p></div>}
              </div>
              <div id={"offer-"+program.id} className="my-2 scroll-mt-52 grid gap-1 rounded-lg bg-[#faf7f7] p-3 text-sm sm:grid-cols-2">
                {program.sponsored && <b>{t("Реклама","Reklama","Advertisement")}</b>}
                {needsReview(program) && <strong className="text-amber-900 sm:col-span-2">{t("Лимиты банка противоречат друг другу. Только пример.","Limitlar mos emas. Faqat misol.","Conflicting bank limits. Example only.")}</strong>}
                <span>{t("Проверка","Tekshiruv","Checked")} · {program.checkedAt ?? "—"} {stale(program.checkedAt,today) && t("· требует сверки","· tekshirish kerak","· needs review")}</span>
                <span>{program.market==="both" ? t("Оба рынка","Ikkala bozor","Both markets") : program.market==="primary" || (!program.market && program.nrg) ? t("Первичный","Birlamchi","Primary") : program.market==="secondary" ? t("Вторичный","Ikkilamchi","Secondary") : t("Рынок уточнить","Bozor noma’lum","Market unknown")}</span>
                <span>{t("Самозанятые","O‘zini o‘zi band qilganlar","Self-employed")} · {program.incomeTypes && !program.incomeTypes.includes("self-employed") ? t("нет","yo‘q","no") : program.selfEmployedMinDown !== undefined || program.incomeTypes?.includes("self-employed") ? t("возможно","mumkin","possible") : t("уточнить","aniqlang","check")}</span>
                <span>{t("Госсубсидия","Davlat subsidiyasi","State subsidy")} · {program.subsidy===undefined?t("уточнить","aniqlang","check"):program.subsidy?t("возможна","mumkin","possible"):t("нет","yo‘q","no")}</span>
                <span>{t("ПСК банка, годовых","Bank kreditining to‘liq qiymati, yillik","Bank-disclosed APR")} · {program.apr===undefined?t("уточнить","aniqlang","check"):pct(program.apr)}</span>
                <span>{t("Комиссии","Komissiya","Fees")} · {program.fees===undefined?t("уточнить","aniqlang","check"):money(program.fees)}</span>
                <span>{t("Страхование","Sug‘urta","Insurance")} · {program.insurance===undefined?t("уточнить","aniqlang","check"):money(program.insurance)}</span>
                {costs && <>
                  <span>{t("Переплата","Ortiqcha to‘lov","Overpayment")} {costs.complete?"":"≥ "}{money(costs.overpayment)}</span>
                  <span>{costs.complete?t("Всего по кредиту","Jami to‘lov","Total loan payments"):t("Известные выплаты","Ma’lum to‘lovlar","Known payments")} · {money(costs.total)}</span>
                  {deposit!==undefined && <span>{t("Взнос от","Badal","Min. down")} {money(deposit)}</span>}
                  {number(exchange)>0 && <span>≈ {fmt(quote!.payment/number(exchange),2)} USD / {t("мес.","oy","mo")} · Σ ≈ {fmt(costs.total/number(exchange),2)} USD</span>}
                </>}
              </div>
              {quote?.status === "ineligible" || quote?.status === "needs-rate" ? <>
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                  <strong>{quote.status === "ineligible" ? t("Не подходит", "Mos kelmaydi", "Does not match") : t("Нужно уточнить", "Aniqlashtirish kerak", "Needs confirmation")} · </strong>{reasonText(quote)}
                </p>
                <p className="mt-2 text-sm text-[#4b3540]">{t("Пример тарифа из таблицы", "Jadvaldagi tarif misoli", "Example tariff from the table")} · {ruleText(preview[phase])}</p>
              </> : <p className="mt-2 text-sm text-[#4b3540]"><span className="font-semibold">{t("Ставка", "Stavka", "Rate")} · </span>{quote?.status === "ok" ? quote.parts.map(part=>pct(part.rate)).join(" / ") : ruleText(preview[phase])}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {program.source && <a href={program.source} target="_blank" rel="noreferrer" className="text-sm text-[#781e38] underline underline-offset-4">
                  {t("Источник банка / партнёра ↗", "Bank / hamkor manbasi ↗", "Bank / partner source ↗")}</a>}
                <button type="button" className="text-sm font-semibold text-[#781e38] underline underline-offset-4"
                  aria-expanded={expanded === program.id} onClick={() => setExpanded(expanded === program.id ? "" : program.id)}>
                  {expanded === program.id ? t("Скрыть условия", "Shartlarni yopish", "Hide terms") : t("Условия и источник", "Shartlar va manba", "Terms and source")}
                </button>
                {validInput && quote?.status !== "ineligible" && <button type="button"
                  className="rounded-lg bg-[#781e38] px-3 py-2 text-sm font-semibold text-white"
                  onClick={() => { setSelected(program.id); setDownloadStatus(""); requestAnimationFrame(() => {
                    document.getElementById("mortgage-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }); }}>
                  {t("Расчёт и график", "Hisob va jadval", "Calculation and schedule")}
                </button>}
              </div>
              {expanded === program.id && <div className="mt-3 space-y-2 border-t border-[#eadde1] pt-3 text-sm">
                {program.tariffs.filter((item, index, all) => !item.months || all.findIndex((x) => x.minDown === item.minDown && x.months === item.months) === index)
                  .map((item) => <div key={`${item.minDown}-${item.months ?? "any"}`} className="rounded-lg bg-[#faf3f6] p-2">
                    <strong>{item.minDownExclusive ? t("Взнос свыше", "Boshlang‘ich to‘lovdan yuqori", "Down above") : t("Взнос от", "Boshlang‘ich to‘lov kamida", "Down from")} {pct(item.minDown)}{item.months ? ` · ${program.termBands ? t("до", "gacha", "up to") + " " : ""}${item.months} ${t("мес.", "oy", "months")}` : ""}</strong>
                    {program.userProvided ? <p>{t("Ориентир для взноса 30%. Для промежуточных взносов условия уточняйте.", "30% to‘lov uchun mo‘ljal. Oraliq to‘lovlarni aniqlang.", "Indicative rate for 30% down. Confirm terms for intermediate amounts.")} {ruleText(item.construction)}</p> : <>
                      <p>{t("До кадастра", "Kadastrgacha", "Before registration")}: {ruleText(item.construction)}</p>
                      <p>{t("После кадастра", "Kadastrdan keyin", "After registration")}: {ruleText(item.registered)}</p>
                    </>}
                    {item.maxLoan && <p>{t("Лимит", "Limit", "Limit")}: {money(item.maxLoan)}</p>}
                  </div>)}

                {!program.source && !program.userProvided && <p className="text-[#6c525d]">{t("Ранее внесённая таблица. Уточните тариф у банка.", "Avval kiritilgan jadval. Tarifni bankdan aniqlang.", "Previously entered tariff table. Confirm terms with the bank.")}</p>}
                {quote?.status === "ok" && <div className="space-y-1">
                  {quote.parts.map((part, index) => <p key={index}>{t("Часть кредита", "Kredit qismi", "Loan portion")} {money(part.amount)} · {pct(part.rate)} · {part.months} {t("мес.", "oy", "mo.")} · {money(part.payment)} / {t("мес.", "oy", "mo.")} · {t("Проценты за срок", "Muddatdagi foizlar", "Total interest")} {money(part.interest)}</p>)}
                  <p>{t("Проценты за срок", "Muddatdagi foizlar", "Total interest")}: {money(quote.interest)}</p>
                </div>}
              </div>}
            </article>;
          })}
              </div>
            </details>;
          })}
        </div>
        {active && validInput && active.quote?.status !== "ineligible" && <section id="mortgage-result" className="mt-5 scroll-mt-4 rounded-2xl border border-[#dfccd3] bg-[#fffafb] p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#781e38]">A.G.A. Estate</p>
          <h3 className="mt-1 text-lg font-semibold">{t("Ставка и график", "Stavka va jadval", "Rate and schedule")} · {bankName(active.program.bank)}</h3>
          <p className="mt-1 text-sm text-[#6c525d]">{productName(active.program)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {([false, true] as const).map((manual) => <button key={String(manual)} type="button" aria-pressed={(manualRate !== undefined) === manual}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${(manualRate !== undefined) === manual ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#dfccd3] text-[#781e38]"}`}
              onClick={() => {
                if (!manual) setActiveRate(undefined);
                else if (manualRate === undefined) {
                  const rule = findTariff(active.program, input)?.[phase];
                  setActiveRate(String(active.quote?.parts[0]?.rate ?? (typeof rule?.base === "number" ? rule.base : "")));
                }
              }}>{manual ? t("Своя ставка", "O‘z stavkam", "Custom rate") : t("Автоматически", "Avtomatik", "Automatic")}</button>)}
          </div>
          {manualRate !== undefined ? <label className="mt-3 block max-w-sm text-sm">{t("Годовая ставка, %", "Yillik stavka, %", "Annual rate, %")}
            <input className={field} type="number" min="0" max="100" step="0.01" value={manualRate} onChange={(event) => setActiveRate(event.target.value)} />
          </label> : <div className="mt-3 text-sm">
            <p className="font-semibold">{t("Ставка по введённому взносу", "Kiritilgan to‘lov bo‘yicha stavka", "Rate for the entered down payment")}</p>
            {effectiveQuote?.status === "ok" ? effectiveQuote.parts.map((part, i) => <p key={i} className="mt-1 text-[#4b3540]">{pct(part.rate)} · {money(part.amount)} · {part.months} {t("мес.", "oy", "mo.")} · {money(part.payment)} / {t("мес.", "oy", "mo.")} · {t("Проценты за срок", "Muddatdagi foizlar", "Total interest")} {money(part.interest)}</p>)
              : <p className="mt-1 text-amber-900">{active.quote ? reasonText(active.quote) : ""}</p>}
          </div>}
          {manualRate !== undefined && <p className="mt-2 text-xs text-[#6c525d]">{t("Ручная ставка применяется ко всей сумме кредита. Уточните её в банке.",
            "Qo‘lda kiritilgan stavka butun kreditga qo‘llanadi. Uni bankdan aniqlang.", "The manual rate applies to the entire loan. Confirm it with the bank.")}</p>}
          {manualRate !== undefined && !validManualRate && <p role="alert" className="mt-2 text-sm text-red-800">{t("Введите ставку от 0 до 100%.", "0 dan 100% gacha stavka kiriting.", "Enter a rate between 0 and 100%.")}</p>}
          {effectiveQuote?.status === "ok" && <div className="mt-4 space-y-2">
            <p className="text-lg font-semibold text-[#781e38]">{t("Первый платёж", "Birinchi to‘lov", "First payment")} · {money(effectiveQuote.payment)}</p>
            <p className="text-sm">{t("Проценты за срок", "Muddatdagi foizlar", "Total interest")} · {money(effectiveQuote.interest)}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pdfBusy} className="rounded-lg bg-[#781e38] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void savePdf()}>
                {pdfBusy ? t("Готовлю PDF…", "PDF tayyorlanmoqda…", "Preparing PDF…") : t("Скачать PDF", "PDF yuklab olish", "Download PDF")}</button>
              <button type="button" className="rounded-lg border border-[#781e38] px-4 py-2 text-sm font-semibold text-[#781e38]" onClick={() => { const report = makeReport(); if (report) downloadMortgageCsv(report); }}>
                {t("Скачать график CSV", "Jadvalni CSV yuklab olish", "Download schedule CSV")}</button>
            </div>
          </div>}
          {downloadStatus && <p role="status" className="mt-2 text-sm text-red-800">{downloadStatus}</p>}
        </section>}
        {active && effectiveQuote?.status === "ok" && schedule.length > 0 && <details className="mt-4">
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

