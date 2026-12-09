// Keeping prices current by hand, in builds (or for the rate) that fetch nothing.

import { toISODate } from './dates';
import type { ISODate, Quote, Quotes, TradeEntry } from './types';
import { USDKRW_SYMBOL } from './types';

const DAY_MS = 86_400_000;

export type PriceReminder = {
  /** Symbols whose price is more than `days` old, oldest first. */
  stale: string[];
  /** Instruments with no price at all (valued at average cost meanwhile). The rate is never "missing": a USD trade's rate stands in. */
  missing: string[];
};

/**
 * Which of `symbols` need a fresh price typed in. The caller passes only what this build cannot
 * fetch (held instruments when it fetches no quotes, USD/KRW when it fetches no rate), so a price
 * that a refresh would replace never triggers the reminder.
 */
export function priceReminder(quotes: Quotes, symbols: readonly string[], now: Date, days: number): PriceReminder {
  const cutoff = now.getTime() - days * DAY_MS;
  const stale = symbols
    .filter((s) => quotes[s] && Date.parse(quotes[s].asOf) < cutoff)
    .sort((a, b) => Date.parse(quotes[a].asOf) - Date.parse(quotes[b].asOf));
  const missing = symbols.filter((s) => !quotes[s] && s !== USDKRW_SYMBOL);
  return { stale, missing };
}

/**
 * The prices a trade can stand for, so someone who buys regularly rarely updates prices by hand:
 * the instrument's price and, for a dollar trade when `withRate`, the rate, both as typed prices.
 * A trade dated today is stamped `now`; an earlier one, noon of its day. Days decide what is newer:
 * a trade replaces a price from an earlier day, and today's trade also one from today. So a past
 * trade entered late never replaces a fresher price. Only a price that differs from the stored one
 * comes back: a form prefilled from an old price, saved as is, must not make that old price look
 * checked today.
 */
export function pricesFromTrade(
  t: Pick<TradeEntry, 'symbol' | 'price' | 'currency' | 'fxRate' | 'date'>,
  quotes: Quotes,
  { today, now, withRate }: { today: ISODate; now: Date; withRate: boolean },
): Quote[] {
  const [y, m, d] = t.date.split('-').map(Number);
  const asOf = t.date === today ? now.toISOString() : new Date(y, m - 1, d, 12).toISOString();
  const newer = (stored: Quote) => {
    const day = toISODate(new Date(stored.asOf));
    return day < t.date || (day === t.date && t.date === today);
  };
  const news = (symbol: string, price: number) =>
    price > 0 && (!quotes[symbol] || (quotes[symbol].price !== price && newer(quotes[symbol])));
  const out: Quote[] = [];
  if (news(t.symbol, t.price)) out.push({ symbol: t.symbol, price: t.price, currency: t.currency, asOf, source: 'manual' });
  if (withRate && t.currency === 'USD' && news(USDKRW_SYMBOL, t.fxRate))
    out.push({ symbol: USDKRW_SYMBOL, price: t.fxRate, currency: 'KRW', asOf, source: 'manual' });
  return out;
}
