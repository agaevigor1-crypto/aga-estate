import type { Metadata } from "next";
import Link from "next/link";
import { getLandingStats } from "../lib/catalog-server";
import { tashkentDistricts } from "../lib/districts";
import { landingPath, landings } from "../lib/landing";

export const dynamic = "force-dynamic";
const description = "Недвижимость в Ташкенте: новостройки, квартиры, дома, аренда и коммерческие помещения. Цены по объявлениям, районы, ипотека и советы по проверке.";
export const metadata: Metadata = {
  title: "Недвижимость в Ташкенте: цены и объявления",
  description,
  alternates: { canonical: landingPath },
  openGraph: { type: "website", url: "https://www.agaestate.uz" + landingPath, title: "Недвижимость в Ташкенте | A.G.A. Estate", description },
};

export default async function TashkentPage() {
  const stats = await getLandingStats();
  return (
    <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <section className="bg-[#28171e] px-5 py-10 text-white sm:py-14"><div className="mx-auto max-w-6xl">
        <h1 className="text-balance text-3xl font-semibold sm:text-5xl">Недвижимость в Ташкенте</h1>
        <p className="mt-4 max-w-2xl leading-7 text-[#eadde1]">Выберите, что ищете. На каждой странице свежие объявления, цены по районам и список того, что проверить до сделки.</p>
      </div></section>
      <div className="mx-auto max-w-6xl px-5 py-10">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{landings.map(({ slug, short, description: text }) => {
          const count = stats?.[slug]?.count ?? 0;
          return <li key={slug}><Link href={`${landingPath}/${slug}`} className="block h-full rounded-2xl border border-[#eadde1] bg-white p-5 hover:border-[#781e38]"><span className="block text-xl font-semibold text-[#781e38]">{short}</span>{count > 0 && <span className="mt-1 block text-sm font-semibold text-[#4b3540]">Объявлений: {count.toLocaleString("ru-RU")}</span>}<span className="mt-2 block text-sm leading-6 text-[#6c525d]">{text}</span></Link></li>;
        })}</ul>
        <h2 className="mt-12 text-2xl font-semibold">По районам</h2>
        <ul className="mt-4 flex flex-wrap gap-2">{tashkentDistricts.map(({ slug, name }) => <li key={slug}><Link href={`/rayony/${slug}`} className="inline-flex min-h-11 items-center rounded-full border border-[#d9c3ca] bg-white px-4 text-sm font-semibold text-[#781e38] hover:border-[#781e38]">{name}</Link></li>)}</ul>
      </div>
    </main>
  );
}
