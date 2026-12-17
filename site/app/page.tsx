import HomeClient from "./HomeClient";
import { getPropertyNews } from "./lib/property-news-feed";
import { getPublishedProperties } from "./lib/public-properties";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [news, properties] = await Promise.all([
    getPropertyNews(),
    getPublishedProperties(6),
  ]);
  const latestProperties = properties.map(({ id, title, price, currency, district, area, rooms, photos, cadastralVerified }) => ({
    id, title, price, currency, district, area, rooms, cadastralVerified, photo: photos[0],
  }));
  const tickerNews = [...news.slice(0, 3)];
  const nrgNews = news.find(article => article.source.name === "NRG-BI");
  if (nrgNews && !tickerNews.some(article => article.id === nrgNews.id)) tickerNews.push(nrgNews);
  return <HomeClient latestNews={news.slice(0, 3)} tickerNews={tickerNews} latestProperties={latestProperties} />;
}
