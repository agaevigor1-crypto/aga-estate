"use client";

import Link from "next/link";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

export function PartnerTeaser() {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  return <section aria-labelledby="partner-teaser-title" className="mx-auto max-w-7xl px-6 py-8">
    <div className="overflow-hidden rounded-3xl border border-[#9c6173]/40 bg-gradient-to-br from-[#3b222d] via-[#28171e] to-[#60404c] p-6 text-white shadow-lg md:p-10">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#efbdcb]">A.G.A. Estate</p>
          <h2 id="partner-teaser-title" className="mt-2 text-2xl font-bold md:text-4xl">{t("ПАРТНЁРСКИЕ ПРОГРАММЫ", "HAMKORLIK DASTURLARI", "PARTNER PROGRAMS")}</h2>
          <p className="mt-2 text-sm text-white/75">{t("Для риэлторов и агентств недвижимости", "Rieltorlar va ko‘chmas mulk agentliklari uchun", "For real estate agents and agencies")}</p>
          <p className="mt-4 max-w-2xl text-white/90">{t("Совместные продажи и подбор объектов для клиентов. Управляйте заявками в личном кабинете.", "Birgalikdagi savdo va mijozlar uchun obyekt tanlash. So‘rovlarni shaxsiy kabinetda kuzating.", "Collaborate on sales and request properties for clients. Track requests in your personal account.")}</p>
        </div>
        <Link href="/partners" className="shrink-0 rounded-full bg-white px-6 py-3 text-center font-semibold text-[#781e38] hover:bg-[#f8e9ed]">{t("О программах", "Dasturlar haqida", "Explore programs")} →</Link>
      </div>
    </div>
  </section>;
}

export default function PartnerPrograms() {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const programs = [
    {
      title: t("Совместные продажи квартир", "Kvartiralarni birgalikda sotish", "Joint apartment sales"),
      text: t("Выберите объект из каталога и предложите сотрудничество. Менеджер проверит возможность сделки и согласует с вами роли и вознаграждение.", "Katalogdan obyekt tanlab, hamkorlikni taklif qiling. Menejer imkoniyat, vazifalar va haqni siz bilan kelishadi.", "Choose a listing and propose a collaboration. Our manager will review availability and agree on roles and compensation with you."),
    },
    {
      title: t("Подбор для клиента", "Mijoz uchun tanlov", "Client property search"),
      text: t("Укажите район, бюджет и пожелания без персональных данных клиента. Мы рассмотрим запрос и свяжемся с вами для подбора.", "Mijozning shaxsiy ma’lumotlarisiz tuman, byudjet va istaklarni kiriting. So‘rovni ko‘rib chiqib, siz bilan bog‘lanamiz.", "Enter the district, budget and requirements without client personal data. We will review the request and contact you about the search."),
    },
  ];
  return <main className="min-h-screen bg-[#f7f3f4] px-5 py-10 text-[#28171e] md:py-16">
    <div className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#781e38]">A.G.A. Estate</p>
      <h1 className="mt-3 text-3xl font-bold md:text-5xl">{t("Партнёрские программы", "Hamkorlik dasturlari", "Partner programs")}</h1>
      <p className="mt-3 text-lg text-[#68545d]">{t("Для риэлторов и агентств недвижимости", "Rieltorlar va ko‘chmas mulk agentliklari uchun", "For real estate agents and agencies")}</p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {programs.map((program, index) => <section key={index} className="rounded-2xl border border-[#e5d7dd] bg-white p-6 shadow-sm">
          <span className="text-sm font-semibold text-[#9c6173]">0{index + 1}</span>
          <h2 className="mt-2 text-xl font-semibold">{program.title}</h2>
          <p className="mt-3 leading-relaxed text-[#68545d]">{program.text}</p>
        </section>)}
      </div>
      <section className="mt-7 rounded-2xl border border-[#e5d7dd] bg-white p-6">
        <h2 className="text-xl font-semibold">{t("Как начать", "Qanday boshlash mumkin", "How to get started")}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[#68545d]">
          <li>{t("Войдите в кабинет и заполните партнёрский профиль.", "Kabinetga kiring va hamkor profilini to‘ldiring.", "Sign in and complete your partner profile.")}</li>
          <li>{t("Дождитесь проверки профиля командой A.G.A. Estate.", "A.G.A. Estate jamoasi profilingizni tekshirishini kuting.", "Wait for the A.G.A. Estate team to review your profile.")}</li>
          <li>{t("Отправьте заявку и отслеживайте её статус в кабинете. Условия сделки согласуются отдельно.", "So‘rov yuboring va holatini kabinetda kuzating. Bitim shartlari alohida kelishiladi.", "Submit a request and track its status. Deal terms are agreed separately.")}</li>
        </ol>
        <Link href="/partners/cabinet" className="mt-6 inline-block rounded-full bg-[#781e38] px-6 py-3 font-semibold text-white hover:bg-[#602037]">{t("Личный кабинет партнёра", "Hamkorning shaxsiy kabineti", "Partner dashboard")} →</Link>
      </section>
    </div>
  </main>;
}
