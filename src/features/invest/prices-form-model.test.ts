import { describe, expect, it } from 'vitest';

import type { PriceRow } from './prices-form-model';
import { parseBulkPrices, placeholderText } from './prices-form-model';

const now = new Date('2026-12-09T03:00:00Z');
const rows: PriceRow[] = [
  { symbol: '005930.KS', currency: 'KRW', current: 71000 },
  { symbol: 'VOO', currency: 'USD', current: 512.3 },
  { symbol: '069500.KS', currency: 'KRW', current: null },
  { symbol: 'KRW=X', currency: 'KRW', current: 1385.2 },
];
const start: Record<string, string> = {};

describe('parseBulkPrices', () => {
  it('shows the price in use as each empty field’s placeholder', () => {
    expect(Object.fromEntries(rows.map((r) => [r.symbol, placeholderText(r)]))).toEqual({
      '005930.KS': '71,000',
      VOO: '512.3',
      '069500.KS': '',
      'KRW=X': '1,385.2',
    });
  });

  it('saves nothing when no field was filled in', () => {
    expect(parseBulkPrices(rows, start, now)).toEqual({ quotes: [] });
  });

  it('saves only the filled-in fields as prices typed now', () => {
    const r = parseBulkPrices(rows, { ...start, '005930.KS': '72,500', '069500.KS': '38,000', 'KRW=X': '1,390.5' }, now);
    expect(r).toEqual({
      quotes: [
        { symbol: '005930.KS', price: 72500, currency: 'KRW', asOf: '2026-12-09T03:00:00.000Z', source: 'manual' },
        { symbol: '069500.KS', price: 38000, currency: 'KRW', asOf: '2026-12-09T03:00:00.000Z', source: 'manual' },
        { symbol: 'KRW=X', price: 1390.5, currency: 'KRW', asOf: '2026-12-09T03:00:00.000Z', source: 'manual' },
      ],
    });
  });

  it('keeps a price whose field was left empty', () => {
    expect(parseBulkPrices(rows, { ...start, VOO: '  ' }, now)).toEqual({ quotes: [] });
  });

  it('saves the same price typed again, so its date says it was checked today', () => {
    expect(parseBulkPrices(rows, { VOO: '512.3' }, now)).toEqual({
      quotes: [{ symbol: 'VOO', price: 512.3, currency: 'USD', asOf: '2026-12-09T03:00:00.000Z', source: 'manual' }],
    });
  });

  it('refuses the whole save when a field cannot be read, naming each field', () => {
    const r = parseBulkPrices(rows, { ...start, VOO: 'abc', 'KRW=X': '0', '005930.KS': '72,000' }, now);
    expect(r).toEqual({ errors: { VOO: expect.any(String), 'KRW=X': expect.any(String) } });
  });
});
