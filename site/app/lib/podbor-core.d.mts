export const PODBOR_BOT: string;
export const PER_RUN: number;
export function usableSearches(searches: string[]): string[];
export function startCode(text: unknown): string | null;
export function alertText(property: { id: string; title: string; rooms: number; area: number; floor: number; totalFloors: number; district: string; price: number; currency: string }): string;
