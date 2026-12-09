import type { Currency, Entry, Quote, Quotes, TradeEntry } from './types';
import { USDKRW_SYMBOL } from './types';

const EPSILON = 1e-9;

export type Holding = {
  symbol: string;
  currency: Currency;
  quantity: number;
  /** Cost basis of the remaining quantity. */
  costNative: number;
  costKRW: number;
  avgCostNative: number;
  avgCostKRW: number;
  /** Realized P/L from sells, in KRW at each trade's FX. */
  realizedKRW: number;
};

export const tradeAmountNative = (t: TradeEntry) => t.quantity * t.price;
export const tradeAmountKRW = (t: TradeEntry) => t.quantity * t.price * t.fxRate;

/** Trades in date order; same-day trades keep ledger order. */
export function tradesInOrder(entries: readonly Entry[]): TradeEntry[] {
  return entries
    .filter((e): e is TradeEntry => e.kind === 'trade')
    .map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i))
    .map(({ t }) => t);
}

/**
 * Moving-average cost per symbol. A sell realizes P/L against the current
 * average and leaves the average unchanged. A sell larger than the position
 * is clamped to the position (the form prevents it; edits can still cause it).
 */
export function holdings(entries: readonly Entry[]): Holding[] {
  const bySymbol = new Map<string, Holding>();
  for (const t of tradesInOrder(entries)) {
    const h = bySymbol.get(t.symbol) ?? {
      symbol: t.symbol,
      currency: t.currency,
      quantity: 0,
      costNative: 0,
      costKRW: 0,
      avgCostNative: 0,
      avgCostKRW: 0,
      realizedKRW: 0,
    };
    if (t.side === 'buy') {
      h.quantity += t.quantity;
      h.costNative += tradeAmountNative(t);
      h.costKRW += tradeAmountKRW(t);
    } else {
      const qty = Math.min(t.quantity, h.quantity);
      if (qty > 0) {
        const avgNative = h.costNative / h.quantity;
        const avgKRW = h.costKRW / h.quantity;
        h.realizedKRW += qty * (t.price * t.fxRate - avgKRW);
        h.costNative -= qty * avgNative;
        h.costKRW -= qty * avgKRW;
        h.quantity -= qty;
      }
    }
    if (h.quantity < EPSILON) {
      h.quantity = 0;
      h.costNative = 0;
      h.costKRW = 0;
    }
    h.avgCostNative = h.quantity > 0 ? h.costNative / h.quantity : 0;
    h.avgCostKRW = h.quantity > 0 ? h.costKRW / h.quantity : 0;
    bySymbol.set(t.symbol, h);
  }
  return [...bySymbol.values()];
}

export type FxRate = { rate: number; asOf: string; source: 'live' | 'manual' | 'trade' };

/** USD/KRW from the quote cache, else the most recent USD trade's rate. */
export function usdKrw(quotes: Quotes, entries: readonly Entry[]): FxRate | null {
  const q = quotes[USDKRW_SYMBOL];
  if (q) return { rate: q.price, asOf: q.asOf, source: q.source };
  const lastUsd = tradesInOrder(entries)
    .filter((t) => t.currency === 'USD')
    .at(-1);
  return lastUsd ? { rate: lastUsd.fxRate, asOf: lastUsd.date, source: 'trade' } : null;
}

export type Market = 'domestic' | 'overseas';
export const marketOf = (c: Currency): Market => (c === 'KRW' ? 'domestic' : 'overseas');

export type Position = Holding & {
  /** null when no price is known; the position is then valued at cost. */
  quote: Quote | null;
  priceNative: number;
  valueKRW: number;
  unrealizedKRW: number;
  returnPct: number;
  weight: number;
};

export type Valuation = {
  positions: Position[];
  valueKRW: number;
  costKRW: number;
  unrealizedKRW: number;
  returnPct: number;
  realizedKRW: number;
  byMarket: Record<Market, number>;
};

/**
 * Values open positions at the cached quote. USD positions convert at
 * `usdkrw`; without one they fall back to their own average trade FX.
 */
export function valuation(hs: readonly Holding[], quotes: Quotes, usdkrw: number | null): Valuation {
  const open = hs.filter((h) => h.quantity > 0);
  const priced = open.map((h) => {
    const quote = quotes[h.symbol] ?? null;
    const priceNative = quote ? quote.price : h.avgCostNative;
    const fx = h.currency === 'KRW' ? 1 : (usdkrw ?? h.avgCostKRW / h.avgCostNative);
    const valueKRW = h.quantity * priceNative * fx;
    const unrealizedKRW = valueKRW - h.costKRW;
    return { ...h, quote, priceNative, valueKRW, unrealizedKRW, returnPct: pct(unrealizedKRW, h.costKRW), weight: 0 };
  });
  const valueKRW = sum(priced.map((p) => p.valueKRW));
  const costKRW = sum(priced.map((p) => p.costKRW));
  const positions = priced.map((p) => ({ ...p, weight: valueKRW > 0 ? p.valueKRW / valueKRW : 0 })).sort((a, b) => b.valueKRW - a.valueKRW);
  const byMarket: Record<Market, number> = { domestic: 0, overseas: 0 };
  for (const p of positions) byMarket[marketOf(p.currency)] += p.valueKRW;
  return {
    positions,
    valueKRW,
    costKRW,
    unrealizedKRW: valueKRW - costKRW,
    returnPct: pct(valueKRW - costKRW, costKRW),
    realizedKRW: sum(hs.map((h) => h.realizedKRW)),
    byMarket,
  };
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
