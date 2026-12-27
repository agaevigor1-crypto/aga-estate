export type PreparedNews = {
  id: string; title: string; caption: string; source_name: string; source_url: string; published_at: string;
};
export function prepareNews(story: unknown, now?: Date): PreparedNews | null;
export function isAutoEligible(draft: { published_at: string }, mode: string, since: string | null): boolean;
export function uploadOutcome(payload: unknown): { status: "published" | "uncertain" | "processing"; url: string | null };
export function wrapCardText(value: string, width?: number, maxLines?: number): string[];
export const newsSite: string;
export const newsTelegram: string;
export const profileLine: string;
export const commentLine: string;
export const commentKeywords: string[];
export const commentLinksEnabled: boolean;
export function newsCaption(id: string, caption: string, sourceUrl: string): string;
