// Frankfurter (frankfurter.dev): public reference exchange rates, no key. The app makes one kind
// of request, GET FRANKFURTER_URL, which carries the currency codes it asks about and nothing
// else. Untrusted input: the answer is checked here and turned into 원 per FX_UNIT.

import { FX_CURRENCIES, isOneOf } from '@/domain/categories';
import { addDays, parseISODate, toISODate } from '@/domain/dates';
import { FX_UNIT } from '@/domain/fx';
import type { FxCurrency, FxSnapshot, ISODate } from '@/domain/types';
import { inBounds, LIMITS } from '@/domain/validate';

import { fetchJson } from './http';
import type { FxClient } from './provider';
import { PriceError } from './provider';

/** Latest blended rates with 원 as the base: one row per currency, in units of it per 1 원. */
export const FRANKFURTER_URL = `https://api.frankfurter.dev/v2/rates?base=KRW&quotes=${FX_CURRENCIES.join(',')}`;

/** A "latest" rate older than this is not believed: holidays leave a few days without one, not weeks. */
const MAX_AGE_DAYS = 14;

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * `[{ date, base: "KRW", quote, rate }]` → a snapshot. Every row must be 원-based, for a currency
 * that was asked for, with a finite rate above 0 and a real date; each currency exactly once.
 * The snapshot's date is the oldest row's, so "12월 9일 기준" holds for all three. A date more
 * than a day after `fetchedAt` or MAX_AGE_DAYS before it, or a converted rate outside
 * LIMITS.fxRate, rejects the whole answer.
 */
export function parseFrankfurter(json: unknown, fetchedAt: Date): FxSnapshot {
  const bad = () => new PriceError('bad_response');
  if (!Array.isArray(json)) throw bad();
  const today = toISODate(fetchedAt);
  const [earliest, latest] = [addDays(today, -MAX_AGE_DAYS), addDays(today, 1)];
  const perWon = new Map<FxCurrency, number>();
  let date: ISODate | null = null;
  for (const row of json) {
    if (!isRec(row) || row.base !== 'KRW' || !isOneOf(FX_CURRENCIES, row.quote) || perWon.has(row.quote)) throw bad();
    const rate = row.rate;
    const day = typeof row.date === 'string' ? parseISODate(row.date) : null;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || !day || day < earliest || day > latest) throw bad();
    perWon.set(row.quote, rate);
    if (date === null || day < date) date = day;
  }
  if (date === null) throw bad();
  const krw = {} as Record<FxCurrency, number>;
  for (const c of FX_CURRENCIES) {
    const r = perWon.get(c);
    const value = r === undefined ? NaN : round2(FX_UNIT[c] / r);
    if (!inBounds(value, LIMITS.fxRate)) throw bad();
    krw[c] = value;
  }
  return { date, fetchedAt: fetchedAt.toISOString(), krw };
}

export const frankfurterFx: FxClient = {
  // No headers of our own: the request is the URL and whatever the platform's fetch adds.
  rates: async () => parseFrankfurter(await fetchJson(FRANKFURTER_URL, {}), new Date()),
};
