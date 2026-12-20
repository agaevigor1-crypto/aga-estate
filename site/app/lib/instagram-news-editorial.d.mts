import type { PreparedNews } from "./instagram-news-content.mjs";
export function editWithOpenAI(draft: PreparedNews, options: { apiKey: string; model?: string; fetcher?: typeof fetch }):
  Promise<PreparedNews & { editorial_method: "ai" }>;
