export type Currency = 'INR' | 'USD';
export type Relationship = 'partner' | 'friend' | 'family' | 'colleague' | 'other';

export interface Pick {
  name: string;
  why: string;
  priceBand: string;
  risk: string;
  searchUrl: string;
}

export const relationships: Relationship[];
export const currencies: Currency[];
export function checkedPicks(values: unknown, currency: Currency, budget?: number): Pick[] | null;
export function encodeShare(picks: Pick[], currency: Currency): string | null;
export function decodeShare(value: string): { currency: Currency; picks: Pick[] } | null;
