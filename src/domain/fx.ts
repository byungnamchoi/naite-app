// Exchange rates: which USD/KRW rate values dollar holdings, when to ask for reference rates
// again, and when a rate needs a look by hand. Pure; the store, the screens and the exports
// all call these, so they agree.

import { tradesInOrder } from './portfolio';
import type { Entry, FxCurrency, FxSnapshot, ISODate, ISODateTime, LedgerData, QuoteSource, Settings } from './types';
import { USDKRW_SYMBOL } from './types';

/** How many units each rate is quoted per, as Korean banks list them: 1 달러, 100 엔, 1 유로. */
export const FX_UNIT = { USD: 1, JPY: 100, EUR: 1 } as const satisfies Record<FxCurrency, number>;

/** An automatic refresh asks again this long after the last good rates arrived (they change a few times a day)... */
export const FX_REFRESH_MS = 6 * 60 * 60 * 1000;
/** ...and waits this long after any try, so a failing network is not asked on every return to the app. */
export const FX_RETRY_MS = 15 * 60 * 1000;

const DAY_MS = 86_400_000;
const time = (iso: string) => Date.parse(iso);

/**
 * The USD/KRW rate dollar holdings are valued at, and where it came from: a reference rate
 * (its day, and `asOf` when it arrived), the stored rate (typed by hand, or fetched by an older
 * build), or the last dollar trade's rate (`asOf` its date).
 */
export type FxRate =
  { source: 'reference'; rate: number; date: ISODate; asOf: ISODateTime } | { source: QuoteSource | 'trade'; rate: number; asOf: string };

/** Whether this build fetches reference rates and the user has 환율 자동으로 받기 on. */
export const autoFxOn = (settings: Pick<Settings, 'autoFx'>, canFetch: boolean) => canFetch && settings.autoFx;

/**
 * The one rule for the rate that values dollar holdings.
 * - Automatic rates on: a rate the user typed after choosing them wins, until they choose them
 *   again; otherwise the last reference rate; otherwise the last known one.
 * - Off: the newer of the stored rate and the last reference rate.
 * Either way, with neither, the last dollar trade's rate. null when there is no rate at all.
 */
export function usdKrw(d: Pick<LedgerData, 'quotes' | 'entries' | 'fx' | 'settings'>, canFetch: boolean): FxRate | null {
  const q = d.quotes[USDKRW_SYMBOL];
  const stored: FxRate | null = q ? { source: q.source, rate: q.price, asOf: q.asOf } : null;
  const reference: FxRate | null = d.fx ? { source: 'reference', rate: d.fx.krw.USD, date: d.fx.date, asOf: d.fx.fetchedAt } : null;
  let pick: FxRate | null;
  if (autoFxOn(d.settings, canFetch)) {
    const since = d.settings.autoFxSince;
    const typedSince = stored?.source === 'manual' && (since === null || time(stored.asOf) > time(since));
    pick = typedSince ? stored : (reference ?? stored);
  } else {
    pick = stored && reference ? (time(stored.asOf) >= time(reference.asOf) ? stored : reference) : (stored ?? reference);
  }
  return pick ?? lastTradeRate(d.entries);
}

function lastTradeRate(entries: readonly Entry[]): FxRate | null {
  const t = tradesInOrder(entries)
    .filter((e) => e.currency === 'USD')
    .at(-1);
  return t ? { source: 'trade', rate: t.fxRate, asOf: t.date } : null;
}

/**
 * Whether an automatic refresh should ask for reference rates now: there are none yet, or the
 * last good ones arrived FX_REFRESH_MS ago or more (or claim a time ahead of the clock), and the
 * last try was at least FX_RETRY_MS ago. 새로고침 asks regardless.
 */
export function fxRefreshDue(fx: FxSnapshot | null, lastTry: number | null, now: number): boolean {
  if (lastTry !== null && now - lastTry < FX_RETRY_MS) return false;
  if (!fx) return true;
  const age = now - time(fx.fetchedAt);
  return age >= FX_REFRESH_MS || age < 0;
}

/**
 * Whether the rate in use is over `days` old: by when it was typed, or when a reference rate last
 * arrived, so one that keeps refreshing never is. A trade's rate only stands in and is not checked.
 */
export function rateStale(rate: FxRate | null, now: Date, days: number): boolean {
  return rate !== null && rate.source !== 'trade' && time(rate.asOf) < now.getTime() - days * DAY_MS;
}

/** The snapshot that arrived later, for 불러오기: a backup must not bring older rates back. */
export function newerFx(a: FxSnapshot | null, b: FxSnapshot | null): FxSnapshot | null {
  if (!a || !b) return a ?? b;
  return time(b.fetchedAt) > time(a.fetchedAt) ? b : a;
}
