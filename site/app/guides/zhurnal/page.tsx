import type { Metadata } from "next";
import Link from "next/link";
import JournalHome from "../../components/JournalHome";
import { Cover } from "./Art";
import { articles, factOfDay, journalPath } from "./journal";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "Журнал: как выбрать квартиру в Ташкенте",
  description: "Типы домов Ташкента, планировки на схемах, кирпич или газоблок, дом у канала, этаж и сторона света, лайфхаки на показе и словарь объявлений.",
  alternates: { canonical: journalPath },
};

export default function JournalPage() {
  return <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/guides" className="inline-flex min-h-11 items-center font-semibold text-[#781e38] hover:underline">Полезное и нужное</Link>
      <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Журнал A.G.A. ESTATE</h1>
      <p className="mt-3 max-w-2xl leading-7 text-[#57434b]">Как выбрать квартиру и не пожалеть: дома, планировки, материалы и хитрости показа.</p>
      <div className="mt-6"><JournalHome lang="RU" fact={factOfDay()} tiles={false} /></div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {articles.map(({ slug, title, short, art }) => <Link key={slug} href={journalPath + "/" + slug} className="overflow-hidden rounded-2xl border border-[#e8dce0] bg-white hover:shadow-md">
          <Cover art={art} className="aspect-[3/2] w-full" />
          <span className="block p-3 sm:p-4"><span className="block text-lg font-bold text-[#781e38]">{short}</span><span className="mt-1 block text-sm leading-5 text-[#59454d]">{title}</span></span>
        </Link>)}
        <Link href="/guides/checklist-osmotra-kvartiry" className="flex flex-col justify-end rounded-2xl bg-[#781e38] p-4 text-white hover:bg-[#651b2d]"><span className="text-lg font-bold">Чек-лист</span><span className="mt-1 text-sm leading-5">Отметьте всё прямо на показе</span></Link>
        <a href="https://t.me/+998887519999" target="_blank" rel="noopener noreferrer" className="flex flex-col justify-end rounded-2xl border border-[#781e38] bg-white p-4"><span className="text-lg font-bold text-[#781e38]">Не знаете, что выбрать?</span><span className="mt-1 text-sm leading-5 text-[#59454d]">Спросите нас в Telegram</span></a>
      </div>
    </div>
  </main>;
}
