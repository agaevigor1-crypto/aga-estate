import type { Metadata } from "next";
import HomeClient from "./HomeClient";
import { getPropertyNews } from "./lib/property-news-feed";
import { getPublishedProperties } from "./lib/public-properties";
import { factOfDay } from "./guides/zhurnal/journal";
import { getNewYearCampaign } from "./lib/new-year-2027";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const { active, offerIds } = getNewYearCampaign();
  const [news, properties, offers] = await Promise.all([
    getPropertyNews(),
    getPublishedProperties(6),
    offerIds.length ? getPublishedProperties(undefined, offerIds) : [],
  ]);
  const latestProperties = properties.map(({ id, title, price, currency, district, area, rooms, photos, cadastralVerified }) => ({
    id, title, price, currency, district, area, rooms, cadastralVerified, photo: photos[0],
  }));
  const tickerNews = [...news.slice(0, 3)];
  const nrgNews = news.find(article => article.source.name === "NRG-BI");
  if (nrgNews && !tickerNews.some(article => article.id === nrgNews.id)) tickerNews.push(nrgNews);
  return (
    <HomeClient
      latestNews={news.slice(0, 3)}
      tickerNews={tickerNews}
      latestProperties={latestProperties}
      journalFact={factOfDay()}
      showNewYear={active}
      newYearOfferIds={offers.map(({ id }) => id)}
    />
  );
}
