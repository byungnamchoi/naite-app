import { describe, expect, it } from 'vitest';

import { PriceError } from './provider';
import { parseChart, parseSearch } from './yahoo';
import aapl from './fixtures/chart-aapl.json';
import samsung from './fixtures/chart-005930ks.json';
import notFound from './fixtures/chart-notfound.json';
import search from './fixtures/search-samsung.json';

const fetchedAt = new Date('2026-12-08T12:00:00Z');
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const kindOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof PriceError ? e.kind : 'other';
  }
  return 'no error';
};

describe('parseChart (captured Yahoo payloads)', () => {
  it('parses a US stock into a USD quote and instrument', () => {
    const { quote, instrument } = parseChart(aapl, 'AAPL', fetchedAt);
    expect(quote).toMatchObject({ symbol: 'AAPL', currency: 'USD', source: 'live' });
    expect(quote.price).toBeGreaterThan(0);
    expect(Date.parse(quote.asOf)).toBeLessThanOrEqual(fetchedAt.getTime());
    expect(instrument).toEqual({ symbol: 'AAPL', name: 'Apple Inc.', currency: 'USD', kind: 'stock' });
  });

  it('parses a KRX stock into a KRW quote', () => {
    const { quote, instrument } = parseChart(samsung, '005930.KS', fetchedAt);
    expect(quote.currency).toBe('KRW');
    expect(instrument?.kind).toBe('stock');
  });

  it('maps "symbol not found" to not_found', () => {
    expect(kindOf(() => parseChart(notFound, 'NOPE', fetchedAt))).toBe('not_found');
  });

  it('rejects bad prices, foreign currencies, mismatched symbols and odd timestamps', () => {
    const withMeta = (patch: Record<string, unknown>) => {
      const j = clone(aapl) as { chart: { result: { meta: Record<string, unknown> }[] } };
      Object.assign(j.chart.result[0].meta, patch);
      return j;
    };
    expect(kindOf(() => parseChart(withMeta({ regularMarketPrice: -1 }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart(withMeta({ regularMarketPrice: 0 }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart(withMeta({ regularMarketPrice: '349' }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart(withMeta({ regularMarketPrice: 1e12 }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart(withMeta({ currency: 'JPY' }), 'AAPL', fetchedAt))).toBe('unsupported');
    expect(kindOf(() => parseChart(withMeta({ symbol: 'MSFT' }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart(withMeta({ regularMarketTime: 4e9 }), 'AAPL', fetchedAt))).toBe('bad_response');
    expect(kindOf(() => parseChart('<html>', 'AAPL', fetchedAt))).toBe('bad_response');
  });

  it('cleans and caps remote names', () => {
    const j = clone(aapl) as { chart: { result: { meta: Record<string, unknown> }[] } };
    j.chart.result[0].meta.longName = '<b>Apple</b>\u0007' + 'x'.repeat(500);
    const name = parseChart(j, 'AAPL', fetchedAt).instrument!.name;
    expect(name.length).toBe(60);
    expect(name).not.toContain('\u0007');
  });
});

describe('parseSearch', () => {
  it('keeps KRX and US-listed stocks and ETFs only', () => {
    const symbols = parseSearch(search).map((i) => `${i.symbol}:${i.currency}:${i.kind}`);
    expect(symbols).toContain('005930.KS:KRW:stock');
    expect(symbols).toContain('USNG:USD:etf');
    expect(symbols.some((s) => s.startsWith('SSNLF'))).toBe(false); // OTC
    expect(symbols.some((s) => s.startsWith('SMSN.IL'))).toBe(false); // London
  });

  it('returns nothing for junk', () => {
    expect(parseSearch(null)).toEqual([]);
    expect(parseSearch({ quotes: [{ symbol: 'drop table;' }] })).toEqual([]);
  });
});
