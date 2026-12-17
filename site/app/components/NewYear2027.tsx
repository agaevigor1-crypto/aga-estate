import Image from "next/image";
import Link from "next/link";
import type { SiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import "./new-year-2027.css";

export function NewYearBanner({ language, hasOffers }: { language: SiteLanguage; hasOffers: boolean }) {
  return (
    <section className="new-year-2027-banner" aria-labelledby="new-year-2027-heading">
      <Image
        className="new-year-2027-art"
        src="/new-year-2027/campaign.webp"
        alt="A.G.A ESTATE — NEW YEAR 2027"
        width={1200}
        height={800}
        sizes="(min-width: 1024px) 550px, (min-width: 700px) 55vw, 100vw"
        unoptimized
      />
      <div className="new-year-2027-message">
        <h2 id="new-year-2027-heading">
          {siteText(language, "С Новым годом!", "Yangi yil muborak!", "Happy New Year!")}
        </h2>
        <Link href={hasOffers ? "/catalog?newYear=1#listings" : "/catalog#listings"} className="new-year-2027-link">
          {hasOffers
            ? siteText(language, "Новогодние предложения", "Yangi yil takliflari", "New Year offers")
            : siteText(language, "Смотреть объекты", "Obyektlarni ko‘rish", "Browse listings")}
          <span aria-hidden="true"> →</span>
        </Link>
      </div>
    </section>
  );
}

export function NewYearRibbon({ language }: { language: SiteLanguage }) {
  return (
    <span className="new-year-2027-ribbon">
      <span aria-hidden="true">✦</span>
      {siteText(language, "Новогоднее предложение", "Yangi yil taklifi", "New Year offer")}
    </span>
  );
}
