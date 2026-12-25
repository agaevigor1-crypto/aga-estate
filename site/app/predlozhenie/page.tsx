import SiteMessageForm from "../components/SiteMessageForm";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata = {
  title: "Предложение по сайту",
  description: "Напишите нам, что улучшить на сайте A.G.A. Estate.",
  alternates: { canonical: "/predlozhenie" },
};

export default async function SuggestionPage() {
  const language = await getSiteLanguage();
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-10 text-[#30232a] sm:px-6">
      <h1 className="text-center text-3xl font-bold text-[#781e38]">{siteText(language, "Ваше предложение", "Taklifingiz", "Your suggestion")}</h1>
      <SiteMessageForm kind="suggestion" />
    </main>
  );
}
