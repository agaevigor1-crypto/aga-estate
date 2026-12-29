import type { Metadata } from "next";
import Link from "next/link";
import { checkedOn, helpers, situations, statuses, topics } from "./content";

export const metadata: Metadata = {
  title: "Полезное и нужное: законы, налоги и документы на жильё",
  description: "Что меняется с 2027 года, когда нет налога на наследство и дарственную, налоги при продаже и аренде, юрист, адвокат или нотариус. Узбекистан.",
  alternates: { canonical: "/guides" },
};

const link = "font-semibold text-[#781e38] underline decoration-[#c6a1af] underline-offset-4 hover:decoration-current";
const heading = "scroll-mt-64 text-2xl font-bold sm:text-3xl lg:scroll-mt-36";
const tools = [
  ["/guides/zhurnal", "Журнал: как выбрать квартиру"],
  ["/guides/checklist-osmotra-kvartiry", "Чек-лист: готовая квартира"],
  ["/guides/checklist-osmotra-kvartiry?mode=build", "Чек-лист: строящийся дом"],
  ["/mortgage", "Калькулятор ипотеки"],
  ["/guides/ekzamen-rieltora", "Экзамен риэлтора"],
] as const;

export default function GuidesPage() {
  return <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Полезное и нужное</h1>
      <p className="mt-3 max-w-2xl leading-7 text-[#57434b]">Законы, налоги и документы на жильё в Узбекистане простыми словами. Правила сверены <time dateTime={checkedOn.iso}>{checkedOn.text}</time>.</p>
      <nav aria-label="Инструменты" className="mt-6 grid gap-2 sm:grid-cols-2">
        {tools.map(([href, label]) => <Link key={href} href={href} className="flex min-h-14 items-center justify-between rounded-xl bg-[#781e38] px-4 py-3 font-semibold text-white hover:bg-[#651b2d]">{label}</Link>)}
      </nav>
      <a href="https://age.tashkent.uz/" target="_blank" rel="noopener noreferrer" className="mt-3 flex min-h-14 flex-col justify-center rounded-xl border border-[#781e38] bg-white px-4 py-3 hover:bg-[#f7eef1]">
        <span className="font-semibold text-[#781e38]">Возраст здания на карте: Age Tashkent ↗</span>
        <span className="text-sm leading-6 text-[#59454d]">Открытая карта хокимията: цвет дома показывает, в какой период он построен. Нажмите на дом, чтобы узнать подробности. Загружаться может долго.</span>
      </a>
      <nav aria-label="Темы" className="mt-4 flex flex-wrap gap-2">
        {[...topics.map(({ id, title }) => [id, title]), ["who", "Юрист, адвокат или нотариус"]].map(([id, title]) =>
          <a key={id} href={"#" + id} className="flex min-h-11 items-center rounded-full border border-[#dccbd2] bg-white px-4 text-sm font-semibold text-[#781e38]">{title}</a>)}
      </nav>

      {topics.map(({ id, title, entries }) => <section key={id} aria-labelledby={id} className="mt-10">
        <h2 id={id} className={heading}>{title}</h2>
        <div className="mt-4 divide-y divide-[#eee5e7] rounded-2xl border border-[#e8dce0] bg-white px-5 sm:px-6">
          {entries.map((entry) => <article key={entry.title} className="py-5">
            {entry.status && <p className={"mb-2 w-fit rounded-full px-3 py-1 text-xs font-semibold " + (entry.status === "now" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-950")}>{statuses[entry.status]}</p>}
            <h3 className="text-lg font-bold">{entry.title}</h3>
            {entry.text.map((text) => <p key={text} className="mt-2 leading-7 text-[#4b3540]">{text}</p>)}
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{entry.links.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={link}>{label} ↗</a>)}</p>
          </article>)}
        </div>
      </section>)}

      <section aria-labelledby="who" className="mt-10">
        <h2 id="who" className={heading}>Юрист, адвокат или нотариус</h2>
        <p className="mt-3 max-w-2xl leading-7 text-[#4b3540]">Коротко: <strong>нотариус</strong> оформляет сделку, <strong>юрист</strong> проверяет её за вас, <strong>адвокат</strong> защищает вас в споре.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {helpers.map(({ name, role, when }) => <article key={name} className="rounded-2xl border border-[#e8dce0] bg-white p-5">
            <h3 className="text-xl font-bold text-[#781e38]">{name}</h3>
            <p className="mt-2 leading-7">{role}</p>
            <p className="mt-2 leading-7 text-[#59454d]">{when}</p>
          </article>)}
        </div>
        <h3 className="mt-6 text-lg font-bold">К кому идти</h3>
        <dl className="mt-3 divide-y divide-[#eee5e7] rounded-2xl border border-[#e8dce0] bg-white px-5">
          {situations.map(([question, answer]) => <div key={question} className="grid gap-1 py-4 sm:grid-cols-2 sm:gap-6"><dt className="text-[#59454d]">{question}</dt><dd className="font-semibold">{answer}</dd></div>)}
        </dl>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a className={link} href="https://gov.uz/ru/advice/72/document/2187" target="_blank" rel="noopener noreferrer">Обязанности нотариуса · gov.uz ↗</a>
          <a className={link} href="https://gov.uz/ru/advice/722/document/1267" target="_blank" rel="noopener noreferrer">Помощь адвоката · gov.uz ↗</a>
          <a className={link} href="https://www.lex.uz/acts/1321" target="_blank" rel="noopener noreferrer">Закон о гарантиях адвокатов · LexUZ ↗</a>
        </p>
      </section>

      <p className="mt-10 max-w-3xl text-sm leading-6 text-[#65515a]">БРВ — базовая расчётная величина, на декабрь 2026 года 440 000 сумов. Это справка, а не юридическая консультация. Перед сделкой проверьте действующую редакцию закона и свой случай у нотариуса, юриста или в налоговой.</p>
    </div>
  </main>;
}
