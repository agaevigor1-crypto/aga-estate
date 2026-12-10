import HomeClient from "./HomeClient";
import { getPropertyNews } from "./lib/property-news-feed";

export default async function Home() {
  const [latestNews] = await getPropertyNews();
  return <HomeClient latestNews={latestNews} />;
}
