import { describe, expect, it } from 'vitest';

import { priceReminder, pricesFromTrade } from './prices';
import type { ISODate, Quote } from './types';

const now = new Date('2026-12-09T03:00:00Z');
const q = (symbol: string, asOf: string): Quote => ({ symbol, price: 100, currency: 'KRW', asOf, source: 'manual' });
const quotes = {
  A: q('A', '2026-12-08T03:00:00Z'),
  B: q('B', '2026-11-20T03:00:00Z'),
  C: q('C', '2026-12-02T02:59:59Z'),
  'KRW=X': q('KRW=X', '2026-11-01T00:00:00Z'),
};

describe('priceReminder', () => {
  it('lists prices older than the limit, oldest first', () => {
    expect(priceReminder(quotes, ['A', 'B', 'C', 'KRW=X'], now, 7).stale).toEqual(['KRW=X', 'B', 'C']);
  });

  it('counts a price exactly at the limit as current', () => {
    expect(priceReminder({ C: q('C', '2026-12-02T03:00:00Z') }, ['C'], now, 7).stale).toEqual([]);
  });

  it('lists instruments without any price, but never the rate', () => {
    expect(priceReminder({}, ['A', 'KRW=X'], now, 7)).toEqual({ stale: [], missing: ['A'] });
  });

  it('only looks at the symbols it is given', () => {
    expect(priceReminder(quotes, [], now, 7)).toEqual({ stale: [], missing: [] });
  });
});

describe('pricesFromTrade', () => {
  const now = new Date('2026-12-09T05:00:00.000Z');
  const day = (s: string) => s as ISODate;
  const opts = { today: day('2026-12-09'), now, withRate: true };
  const buy = { symbol: 'VOO', price: 600, currency: 'USD' as const, fxRate: 1390, date: day('2026-12-09') };
  const q = (symbol: string, asOf: string): Quote => ({ symbol, price: 1, currency: 'USD', asOf, source: 'manual' });

  it('takes today’s trade price and rate as typed prices stamped now', () => {
    expect(pricesFromTrade(buy, {}, opts)).toEqual([
      { symbol: 'VOO', price: 600, currency: 'USD', asOf: '2026-12-09T05:00:00.000Z', source: 'manual' },
      { symbol: 'KRW=X', price: 1390, currency: 'KRW', asOf: '2026-12-09T05:00:00.000Z', source: 'manual' },
    ]);
  });

  it('leaves the rate alone when asked to, and a won trade has none', () => {
    expect(pricesFromTrade(buy, {}, { ...opts, withRate: false }).map((x) => x.symbol)).toEqual(['VOO']);
    expect(
      pricesFromTrade({ ...buy, symbol: '005930.KS', currency: 'KRW', fxRate: 1, price: 71000 }, {}, opts).map((x) => x.symbol),
    ).toEqual(['005930.KS']);
  });

  it('dates an earlier trade at noon of its day', () => {
    const [p] = pricesFromTrade({ ...buy, date: day('2026-12-01') }, {}, opts);
    expect(p.asOf.slice(0, 10)).toBe('2026-12-01');
  });

  it('skips a price equal to the stored one, so an old price is not passed off as checked today', () => {
    const same = {
      VOO: { ...q('VOO', '2026-11-01T00:00:00.000Z'), price: 600 },
      'KRW=X': { ...q('KRW=X', '2026-11-01T00:00:00.000Z'), price: 1390 },
    };
    expect(pricesFromTrade(buy, same, opts)).toEqual([]);
    expect(pricesFromTrade({ ...buy, price: 601 }, same, opts).map((x) => x.symbol)).toEqual(['VOO']);
  });

  it('lets today’s trade replace a price typed earlier today, even one stamped later than now', () => {
    const laterToday = { VOO: q('VOO', new Date(2026, 11, 9, 23, 0).toISOString()) };
    expect(pricesFromTrade(buy, laterToday, opts).map((x) => x.symbol)).toEqual(['VOO', 'KRW=X']);
    expect(
      pricesFromTrade({ ...buy, date: day('2026-12-08') }, { VOO: q('VOO', new Date(2026, 11, 8, 20, 0).toISOString()) }, opts).map(
        (x) => x.symbol,
      ),
    ).toEqual(['KRW=X']);
  });

  it('never replaces a fresher price, a fetched one included', () => {
    const fresher = {
      VOO: { ...q('VOO', '2026-12-05T00:00:00.000Z'), source: 'live' as const },
      'KRW=X': q('KRW=X', '2026-11-01T00:00:00.000Z'),
    };
    expect(pricesFromTrade({ ...buy, date: day('2026-12-01') }, fresher, opts).map((x) => x.symbol)).toEqual(['KRW=X']);
    expect(pricesFromTrade(buy, fresher, opts).map((x) => x.symbol)).toEqual(['VOO', 'KRW=X']);
  });
});
