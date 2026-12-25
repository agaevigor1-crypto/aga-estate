import SiteMessageForm from "../components/SiteMessageForm";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata = {
  title: "Работа в Этажах",
  description: "Анкета для тех, кто хочет работать в сфере недвижимости в Ташкенте.",
  alternates: { canonical: "/rabota" },
};

export default async function JobPage() {
  const language = await getSiteLanguage();
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-10 text-[#30232a] sm:px-6">
      <h1 className="text-center text-4xl font-black uppercase text-[#d3222a]">
        {siteText(language, "Работа в Этажах", "«Etaji»da ish", "Work at Etagi")}
      </h1>
      <p className="text-center">{siteText(language, "Заполните короткую анкету или позвоните нам.", "Qisqa anketani to‘ldiring yoki qo‘ng‘iroq qiling.", "Fill in a short form or call us.")}</p>
      <a href="tel:+998887519999" className="block rounded-full border-2 border-[#d3222a] px-5 py-3 text-center text-2xl font-bold text-[#d3222a]">+998 88 751 99 99</a>
      <SiteMessageForm kind="job" />
    </main>
  );
}
