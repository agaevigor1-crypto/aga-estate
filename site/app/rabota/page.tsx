import SiteMessageForm from "../components/SiteMessageForm";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata = {
  title: "Работа риэлтором в Ташкенте — вакансия",
  description: "Вакансия риэлтора в Ташкенте: A.G.A ESTATE, «Работа в Этажах». Заполните короткую анкету или позвоните +998 88 751 99 99.",
  alternates: { canonical: "/rabota" },
  openGraph: {
    title: "Работа в Этажах: вакансия риэлтора в Ташкенте",
    description: "Заполните короткую анкету или позвоните +998 88 751 99 99.",
    url: "/rabota",
  },
};

const duties = [
  ["Искать объекты и клиентов", "Obyekt va mijozlarni topish", "Find properties and clients"],
  ["Показывать квартиры и дома", "Kvartira va uylarni ko‘rsatish", "Show apartments and houses"],
  ["Сопровождать сделку до конца", "Bitimni oxirigacha olib borish", "Guide the deal to completion"],
] as const;

// Разметка вакансии для поиска по работе Google: тот же текст, что виден на странице.
const jobPosting = {
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Риэлтор (агент по недвижимости)",
  description: `<p>A.G.A ESTATE ищет риэлтора в Ташкенте.</p><ul>${duties.map(([ru]) => `<li>${ru}</li>`).join("")}</ul><p>Заполните анкету на этой странице или позвоните +998 88 751 99 99.</p>`,
  datePosted: "2026-12-25",
  hiringOrganization: { "@type": "Organization", name: "A.G.A ESTATE", sameAs: "https://www.agaestate.uz" },
  jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Ташкент", addressCountry: "UZ" } },
  directApply: true,
};

export default async function JobPage() {
  const language = await getSiteLanguage();
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-10 text-[#30232a] sm:px-6">
      <h1 className="text-center text-4xl font-black uppercase text-[#d3222a]">
        {siteText(language, "Работа в Этажах", "«Etaji»da ish", "Work at Etagi")}
      </h1>
      <p className="text-center">{siteText(language, "Заполните короткую анкету или позвоните нам.", "Qisqa anketani to‘ldiring yoki qo‘ng‘iroq qiling.", "Fill in a short form or call us.")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPosting).replace(/</g, "\\u003c") }} />
      <section className="rounded-2xl border border-[#eadde1] bg-white p-5">
        <h2 className="text-xl font-bold">{siteText(language, "Ищем риэлтора в Ташкенте", "Toshkentda rieltor qidiryapmiz", "Hiring a realtor in Tashkent")}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {duties.map(([ru, uz, en]) => <li key={ru}>{siteText(language, ru, uz, en)}</li>)}
        </ul>
      </section>
      <a href="tel:+998887519999" className="block rounded-full border-2 border-[#d3222a] px-5 py-3 text-center text-2xl font-bold text-[#d3222a]">+998 88 751 99 99</a>
      <SiteMessageForm kind="job" />
    </main>
  );
}
