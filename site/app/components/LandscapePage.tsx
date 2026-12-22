import Image from "next/image";
import Link from "next/link";
import { landscapes } from "../lib/landscapes";
import { getSiteLanguage } from "../lib/site-language-server";

type Landscape = (typeof landscapes)[number];

const descriptions = {
  charvak: {
    RU: "С ближнего берега виден скалистый мыс. За ним вода светлеет, а дальний берег почти сливается с горами. В водохранилище впадают реки Пскем и Чаткал.",
    UZ: "Yaqin qirg‘oqda qoyali burun ko‘rinadi. Uning ortida suv rangi ochilib, olis qirg‘oq tog‘larga tutashib ketadi. Suv omboriga Piskom va Chatqol daryolari quyiladi.",
    EN: "A rocky headland separates the dark water near the shore from the pale blue of the distant mountains. The Pskem and Chatkal rivers feed the reservoir.",
  },
  kyzylkum: {
    RU: "Этот вид открывается у крепости Аяз-Кала в Каракалпакстане. Среди песков видны редкие кустарники, а на горизонте тянется цепь невысоких холмов.",
    UZ: "Bu manzara Qoraqalpog‘istondagi Ayozqal’a yaqinida suratga olingan. Qumlar orasida siyrak butalar o‘sadi, ufqda esa past tepaliklar ko‘rinadi.",
    EN: "This view was photographed near the Ayaz-Kala fortress in Karakalpakstan. Scattered shrubs grow in the sand, with low hills on the horizon.",
  },
};

export async function landscapeMetadata(place: Landscape) {
  const language = await getSiteLanguage();
  const title = place[language === "EN" ? "en" : language === "UZ" ? "uz" : "ru"];
  const description = language === "EN" ? place.factEn : language === "UZ" ? place.factUz : place.factRu;
  const url = "/" + place.id;
  const images = ["/hero-tashkent/" + place.id + ".webp"];
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, images },
    twitter: { card: "summary_large_image" as const, title, description, images },
  };
}

export default async function LandscapePage({ place }: { place: Landscape }) {
  const lang = await getSiteLanguage();
  const { title, description } = await landscapeMetadata(place);
  const next = place.id === "charvak" ? landscapes[1] : landscapes[0];
  const label = lang === "EN" ? "en" : lang === "UZ" ? "uz" : "ru";
  return (
    <main className="min-h-screen bg-[#fbf8f6] text-[#351d26]">
      <article className="mx-auto max-w-5xl px-5 py-6 sm:px-10 sm:py-12">
        <nav className="flex items-center justify-between gap-4 text-sm font-medium text-[#781e38]">
          <Link href="/" className="py-3 hover:underline">← {lang === "EN" ? "Home" : lang === "UZ" ? "Bosh sahifa" : "Главная"}</Link>
          <Link href={"/" + next.id} className="py-3 hover:underline">{next[label]} →</Link>
        </nav>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[.18em] text-[#855364]">
          {lang === "EN" ? "Landscapes of Uzbekistan" : lang === "UZ" ? "O‘zbekiston manzaralari" : "Виды Узбекистана"}
        </p>
        <h1 className="my-4 text-4xl font-light sm:text-6xl">{title}</h1>
        <figure>
          <Image unoptimized loading="eager" src={`/hero-tashkent/${place.id}.webp`} width={place.width} height={place.height}
            className="mx-auto block h-auto max-h-[55vh] w-auto max-w-full rounded-2xl brightness-110 saturate-110" alt={description} />
          <figcaption className="mt-3 text-xs leading-5 text-[#725460]">
            {lang === "EN" ? "Photo" : lang === "UZ" ? "Foto" : "Фото"}{" "}
            <a className="underline" href={place.source}>{place.photographer}</a> · <a className="underline" href={place.licenseUrl}>{place.license}</a> · WebP
          </figcaption>
        </figure>
        <div className="mt-6 max-w-2xl space-y-4 text-lg leading-relaxed">
          <p>{description}</p>
          <p>{descriptions[place.id][lang]}</p>
        </div>
      </article>
    </main>
  );
}
