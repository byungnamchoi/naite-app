import { describe, expect, it } from 'vitest';

import { holdings, usdKrw, valuation } from './portfolio';
import type { Entry, ISODate, Quote, TradeEntry } from './types';

let n = 0;
const trade = (date: string, symbol: string, side: 'buy' | 'sell', quantity: number, price: number, fxRate = 1): TradeEntry => ({
  id: `t${++n}`,
  kind: 'trade',
  date: date as ISODate,
  symbol,
  side,
  quantity,
  price,
  currency: fxRate === 1 ? 'KRW' : 'USD',
  fxRate,
  tagIds: [],
});
const quote = (symbol: string, price: number, currency: 'KRW' | 'USD' = 'KRW'): Quote => ({
  symbol,
  price,
  currency,
  asOf: '2026-12-08T06:30:00.000Z',
  source: 'live',
});

describe('holdings (moving-average cost)', () => {
  it('averages buys, keeps the average on a partial sell, and realizes the difference', () => {
    const entries: Entry[] = [
      trade('2026-01-05', 'A', 'buy', 10, 100),
      trade('2026-02-05', 'A', 'buy', 10, 200),
      trade('2026-03-05', 'A', 'sell', 5, 300),
    ];
    const [a] = holdings(entries);
    expect(a.quantity).toBe(15);
    expect(a.avgCostKRW).toBe(150);
    expect(a.costKRW).toBe(2250);
    expect(a.realizedKRW).toBe(750); // 5 × (300 − 150)
  });

  it('re-averages a buy after a partial sell from the reduced cost basis', () => {
    const entries: Entry[] = [
      trade('2026-01-05', 'A', 'buy', 10, 100),
      trade('2026-02-05', 'A', 'buy', 10, 200),
      trade('2026-03-05', 'A', 'sell', 5, 300),
      trade('2026-04-05', 'A', 'buy', 5, 250),
    ];
    const [a] = holdings(entries);
    expect(a.quantity).toBe(20);
    expect(a.avgCostKRW).toBe(175); // (2250 + 1250) / 20
  });

  it('applies trades in date order even when the ledger is out of order', () => {
    const entries: Entry[] = [trade('2026-03-05', 'A', 'sell', 10, 120), trade('2026-01-05', 'A', 'buy', 10, 100)];
    const [a] = holdings(entries);
    expect(a.quantity).toBe(0);
    expect(a.realizedKRW).toBe(200);
  });

  it('clamps a sell larger than the position', () => {
    const [a] = holdings([trade('2026-01-05', 'A', 'buy', 3, 100), trade('2026-01-06', 'A', 'sell', 5, 110)]);
    expect(a.quantity).toBe(0);
    expect(a.realizedKRW).toBe(30);
  });

  it('tracks USD cost in both currencies at trade-time FX', () => {
    const [v] = holdings([trade('2026-01-05', 'VOO', 'buy', 2, 500, 1300), trade('2026-02-05', 'VOO', 'buy', 2, 600, 1400)]);
    expect(v.avgCostNative).toBe(550);
    expect(v.costKRW).toBe(2 * 500 * 1300 + 2 * 600 * 1400);
    expect(v.avgCostKRW).toBe(1_490_000 / 2);
  });

  it('realizes USD P/L in KRW at the sell-time FX', () => {
    const [v] = holdings([trade('2026-01-05', 'VOO', 'buy', 2, 500, 1300), trade('2026-02-05', 'VOO', 'sell', 1, 600, 1400)]);
    expect(v.realizedKRW).toBe(600 * 1400 - 650_000);
    expect(v.costKRW).toBe(650_000);
  });
});

describe('valuation', () => {
  it('values USD holdings at the current FX, so the return includes the currency move', () => {
    const hs = holdings([trade('2026-01-05', 'VOO', 'buy', 2, 500, 1300)]);
    const v = valuation(hs, { VOO: quote('VOO', 550, 'USD') }, 1400);
    expect(v.valueKRW).toBe(2 * 550 * 1400);
    expect(v.unrealizedKRW).toBe(1_540_000 - 1_300_000);
    expect(v.returnPct).toBeCloseTo((240_000 / 1_300_000) * 100, 10);
    expect(v.byMarket).toEqual({ domestic: 0, overseas: 1_540_000 });
  });

  it('splits domestic and overseas and gives weights that sum to 1', () => {
    const hs = holdings([trade('2026-01-05', 'A', 'buy', 10, 1000), trade('2026-01-05', 'VOO', 'buy', 1, 10, 1000)]);
    const v = valuation(hs, { A: quote('A', 3000), VOO: quote('VOO', 10, 'USD') }, 1000);
    expect(v.byMarket).toEqual({ domestic: 30_000, overseas: 10_000 });
    expect(v.positions.map((p) => [p.symbol, p.weight])).toEqual([
      ['A', 0.75],
      ['VOO', 0.25],
    ]);
  });

  it('values a position without a quote at cost and leaves closed positions out', () => {
    const hs = holdings([
      trade('2026-01-05', 'A', 'buy', 4, 250),
      trade('2026-01-05', 'B', 'buy', 1, 10),
      trade('2026-01-06', 'B', 'sell', 1, 15),
    ]);
    const v = valuation(hs, {}, null);
    expect(v.positions.map((p) => p.symbol)).toEqual(['A']);
    expect(v.positions[0].quote).toBeNull();
    expect(v.valueKRW).toBe(1000);
    expect(v.unrealizedKRW).toBe(0);
    expect(v.realizedKRW).toBe(5);
  });
});

describe('usdKrw', () => {
  it('prefers the cached quote and falls back to the latest USD trade', () => {
    const entries = [trade('2026-01-05', 'VOO', 'buy', 1, 10, 1300), trade('2026-03-05', 'VOO', 'buy', 1, 10, 1350)];
    expect(usdKrw({ 'KRW=X': quote('KRW=X', 1400) }, entries)?.rate).toBe(1400);
    expect(usdKrw({}, entries)).toEqual({ rate: 1350, asOf: '2026-03-05', source: 'trade' });
    expect(usdKrw({}, [])).toBeNull();
  });
});
