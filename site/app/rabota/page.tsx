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

type Phrase = readonly [string, string, string];

const duties = [
  ["Поиск и подбор объектов недвижимости под запрос клиента", "Mijoz so‘rovi bo‘yicha ko‘chmas mulk obyektlarini topish va tanlash", "Find and select properties to match client requests"],
  ["Привлечение клиентов и ведение клиентской базы", "Mijozlarni jalb qilish va mijozlar bazasini yuritish", "Attract clients and maintain a client database"],
  ["Консультирование клиентов по покупке, продаже и аренде", "Mijozlarga sotib olish, sotish va ijara bo‘yicha maslahat berish", "Advise clients on buying, selling and renting"],
  ["Организация и проведение показов объектов", "Obyektlarni ko‘rsatishni tashkil etish va o‘tkazish", "Arrange and conduct property viewings"],
  ["Проведение переговоров между сторонами сделки", "Bitim tomonlari o‘rtasida muzokaralar olib borish", "Negotiate between the parties to a deal"],
  ["Сопровождение сделки на всех этапах до её завершения", "Bitimni yakunigacha barcha bosqichlarda kuzatib borish", "Support each deal through every stage to completion"],
] as const;

const benefits = [
  ["Обучение на всех ступенях развития: от консультирования и холодных звонков до экспертности в законодательстве", "Rivojlanishning barcha bosqichlarida o‘qitish: maslahat berish va sovuq qo‘ng‘iroqlardan qonunchilik bo‘yicha ekspertlikkacha", "Training at every stage: from client consulting and cold calling to expertise in legislation"],
  ["Карьерный рост", "Martaba o‘sishi", "Career growth"],
  ["Работа под брендом международной компании «Этажи»", "«Etaji» xalqaro kompaniyasi brendi ostida ishlash", "Work under the international Etagi brand"],
  ["Офис в престижной локации", "Nufuzli joydagi ofis", "An office in a prestigious location"],
] as const;

const invitation = ["Приглашаем на работу риэлтора в Ташкенте", "Toshkentda rieltorni ishga taklif qilamiz", "We invite you to join us as a realtor in Tashkent"] as const;

// Разметка вакансии для поиска по работе Google: тот же текст, что виден на странице.
const jobPosting = {
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Риэлтор (агент по недвижимости)",
  description: `<p>A.G.A ESTATE приглашает на работу риэлтора в Ташкенте.</p><p>Обязанности:</p><ul>${duties.map(([ru]) => `<li>${ru}</li>`).join("")}</ul><p>Преимущества:</p><ul>${benefits.map(([ru]) => `<li>${ru}</li>`).join("")}</ul><p>Заполните анкету на этой странице или позвоните +998 88 751 99 99.</p>`,
  datePosted: "2026-12-25",
  hiringOrganization: { "@type": "Organization", name: "A.G.A ESTATE", sameAs: "https://www.agaestate.uz" },
  jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Ташкент", addressCountry: "UZ" } },
  directApply: true,
};

const sections: { title: Phrase; items: readonly Phrase[] }[] = [
  { title: ["Обязанности", "Vazifalar", "Responsibilities"], items: duties },
  { title: ["Преимущества", "Afzalliklar", "What we offer"], items: benefits },
];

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
        <h2 className="text-xl font-bold">{siteText(language, ...invitation)}</h2>
        {sections.map(({ title, items }) => (
          <div key={title[0]}>
            <h3 className="mt-4 font-bold">{siteText(language, ...title)}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {items.map(([ru, uz, en]) => <li key={ru}>{siteText(language, ru, uz, en)}</li>)}
            </ul>
          </div>
        ))}
      </section>
      <a href="tel:+998887519999" className="block rounded-full border-2 border-[#d3222a] px-5 py-3 text-center text-2xl font-bold text-[#d3222a]">+998 88 751 99 99</a>
      <SiteMessageForm kind="job" />
    </main>
  );
}
