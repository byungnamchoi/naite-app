import { describe, expect, it } from 'vitest';

import type { ISODate } from '@/domain/types';
import { parseFrankfurter } from '@/services/prices/frankfurter';
import fixture from '@/services/prices/fixtures/frankfurter-rates.json';

import { fxRows } from './fx-rows';
import { rateLine } from './rate-line';

const snapshot = parseFrankfurter(fixture, new Date('2026-12-09T05:36:00.000Z'));

describe('fxRows', () => {
  it('quotes the yen per 100 and the dollar and euro per 1, in 원 to two decimals', () => {
    expect(fxRows(snapshot)).toEqual([
      { code: 'USD', name: '달러', unit: '1 USD', value: '1,317.59원', spoken: '1달러에 1,317.59원' },
      { code: 'JPY', name: '엔', unit: '100 JPY', value: '820.14원', spoken: '100엔에 820.14원' },
      { code: 'EUR', name: '유로', unit: '1 EUR', value: '1,429.84원', spoken: '1유로에 1,429.84원' },
    ]);
  });

  it('names every row before any rates arrive, with no value', () => {
    expect(fxRows(null).map((r) => [r.unit, r.value, r.spoken])).toEqual([
      ['1 USD', null, null],
      ['100 JPY', null, null],
      ['1 EUR', null, null],
    ]);
  });
});

describe('rateLine', () => {
  const now = new Date('2026-12-09T09:00:00+09:00');
  it('names a reference rate by the day it refers to', () => {
    expect(rateLine({ source: 'reference', rate: 1317.59, date: '2026-12-08' as ISODate, asOf: '2026-12-09T05:36:00.000Z' }, now)).toBe(
      '참고 환율 1,317.59원 · 12월 8일 기준',
    );
  });
  it('names a typed rate by the day it was typed', () => {
    expect(rateLine({ source: 'manual', rate: 1320, asOf: '2026-12-09T00:30:00.000Z' }, now)).toBe(
      '직접 입력한 환율 1,320.00원 · 12월 9일',
    );
  });
});
