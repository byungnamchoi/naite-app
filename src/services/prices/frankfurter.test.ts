import { describe, expect, it } from 'vitest';

import { FRANKFURTER_URL, parseFrankfurter } from './frankfurter';
import { PriceError } from './provider';
// A real answer to FRANKFURTER_URL, captured 2026-12-09.
import captured from './fixtures/frankfurter-rates.json';

const fetchedAt = new Date('2026-12-09T05:36:00Z');
const rows = () => structuredClone(captured) as Record<string, unknown>[];
const kind = (json: unknown) => {
  try {
    parseFrankfurter(json, fetchedAt);
    return 'ok';
  } catch (e) {
    return e instanceof PriceError ? e.kind : 'other';
  }
};
const withRow = (quote: string, patch: Record<string, unknown>) => rows().map((r) => (r.quote === quote ? { ...r, ...patch } : r));

describe('the request', () => {
  it('asks for the three currencies against 원 and carries nothing else', () => {
    expect(FRANKFURTER_URL).toBe('https://api.frankfurter.dev/v2/rates?base=KRW&quotes=USD,JPY,EUR');
  });
});

describe('parseFrankfurter', () => {
  it('turns the captured answer into 원 per 1 달러, 100 엔 and 1 유로 with the reference day', () => {
    expect(parseFrankfurter(captured, fetchedAt)).toEqual({
      date: '2026-12-09',
      fetchedAt: '2026-12-09T05:36:00.000Z',
      // 1 / 0.00075896, 100 / 0.12193, 1 / 0.00069938, to the 전 (two decimals).
      krw: { USD: 1317.59, JPY: 820.14, EUR: 1429.84 },
    });
  });

  it('dates the snapshot by its oldest row', () => {
    expect(parseFrankfurter(withRow('JPY', { date: '2026-12-08' }), fetchedAt).date).toBe('2026-12-08');
  });

  it.each([
    ['not a list', { rates: captured }],
    ['HTML', '<html>'],
    ['an empty list', []],
    ['a missing currency', rows().filter((r) => r.quote !== 'JPY')],
    ['a currency twice', [...rows(), rows()[0]]],
    ['a currency not asked for', [...rows(), { date: '2026-12-09', base: 'KRW', quote: 'GBP', rate: 0.0006 }]],
    ['a base other than 원', withRow('USD', { base: 'EUR' })],
    ['no base (원 missing)', rows().map(({ base: _base, ...r }) => r)],
    ['a zero rate', withRow('USD', { rate: 0 })],
    ['a negative rate', withRow('USD', { rate: -0.00075 })],
    ['a rate as text', withRow('USD', { rate: '0.00075896' })],
    ['a non-finite rate', withRow('EUR', { rate: Infinity })],
    ['a NaN rate', withRow('EUR', { rate: NaN })],
    ['a rate that makes 1 달러 worth less than 1원', withRow('USD', { rate: 2 })],
    ['not a date', withRow('USD', { date: 'yesterday' })],
    ['an impossible date', withRow('USD', { date: '2026-02-30' })],
    ['a date two days ahead', withRow('USD', { date: '2026-12-11' })],
    ['a date weeks old', withRow('USD', { date: '2026-11-01' })],
  ])('rejects %s', (_, json) => {
    expect(kind(json)).toBe('bad_response');
  });

  it('accepts tomorrow’s date (another time zone) and a long weekend’s old one', () => {
    expect(kind(withRow('USD', { date: '2026-12-10' }))).toBe('ok');
    expect(kind(withRow('USD', { date: '2026-12-04' }))).toBe('ok');
  });
});
