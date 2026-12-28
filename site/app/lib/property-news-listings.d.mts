export type NewsListing = { title: string; url: string; publishedAt: number };
export function parseSpot(html: string): NewsListing[];
export function parseKun(html: string): NewsListing[];
export function isCityNews(title: string, context?: string): boolean;
