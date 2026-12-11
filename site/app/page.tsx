import HomeClient from "./HomeClient";
import { getPropertyNews } from "./lib/property-news-feed";
import { getPublishedProperties } from "./lib/public-properties";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [news, properties] = await Promise.all([
    getPropertyNews(),
    getPublishedProperties(6),
  ]);
  const latestProperties = properties.map(({ id, title, price, currency, district, area, rooms, photos }) => ({
    id, title, price, currency, district, area, rooms, photo: photos[0],
  }));
  return <HomeClient latestNews={news.slice(0, 3)} latestProperties={latestProperties} />;
}
