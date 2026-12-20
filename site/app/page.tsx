import {feed} from "./market/server";
import HomeClient from "./HomeClient";
import { getPropertyNews } from "./lib/property-news-feed";
import { getPublishedProperties } from "./lib/public-properties";
import { getNewYearCampaign } from "./lib/new-year-2027";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { active, offerIds } = getNewYearCampaign();
  const [news, properties, offers, market] = await Promise.all([
    getPropertyNews(),
    getPublishedProperties(6),
    offerIds.length ? getPublishedProperties(undefined, offerIds) : [],feed(),
  ]);
  const ids=Array.from(new Set(market?.ads.filter(a=>a.plan==="VIP"||a.plan==="TURBO").map(a=>a.property_id)??[]));
  const vip=ids.length ? await getPublishedProperties(undefined,ids):[];
  const latestProperties = properties.filter(p=>!vip.some(v=>v.id===p.id)).map(({ id, title, price, currency, district, area, rooms, photos }) => ({
    id, title, price, currency, district, area, rooms, photo: photos[0],
  }));
  const tickerNews = [...news.slice(0, 3)];
  const nrgNews = news.find(article => article.source.name === "NRG-BI");
  if (nrgNews && !tickerNews.some(article => article.id === nrgNews.id)) tickerNews.push(nrgNews);
  return (
    <HomeClient vip={vip}
      latestNews={news.slice(0, 3)}
      tickerNews={tickerNews}
      latestProperties={latestProperties}
      showNewYear={active}
      newYearOfferIds={offers.map(({ id }) => id)}
    />
  );
}
