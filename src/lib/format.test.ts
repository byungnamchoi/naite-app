import { describe, expect, it } from 'vitest';

import type { ISODate } from '@/domain/types';

import {
  formatAmountInput,
  formatWonCompact,
  formatWonReading,
  formatDate,
  formatFullDate,
  formatMonthDay,
  formatPct,
  formatPrice,
  formatQuantity,
  formatQuoteWhen,
  formatWon,
  formatWonKorean,
  formatWonShort,
  formatYmd,
} from './format';

describe('won formatting', () => {
  it('groups thousands and signs on request', () => {
    expect(formatWon(1234567)).toBe('1,234,567원');
    expect(formatWon(-650000)).toBe('-650,000원');
    expect(formatWon(120000, { sign: true })).toBe('+120,000원');
    expect(formatWon(-0.4)).toBe('0원');
  });

  it('reads large amounts in 조/억/만 units', () => {
    expect(formatWonKorean(345_600_000)).toBe('3억 4,560만원');
    expect(formatWonKorean(300_000_000)).toBe('3억원');
    expect(formatWonKorean(45_600_000)).toBe('4,560만원');
    expect(formatWonKorean(1_234_500_000_000)).toBe('1조 2,345억원');
    expect(formatWonKorean(9_800)).toBe('9,800원');
    expect(formatWonKorean(-120_000_000)).toBe('-1억 2,000만원');
  });

  it('shortens axis labels', () => {
    expect(formatWonShort(340_000_000)).toBe('3.4억');
    expect(formatWonShort(1_200_000_000)).toBe('12억');
    expect(formatWonShort(45_600_000)).toBe('4,560만');
    expect(formatWonShort(0)).toBe('0');
  });
});

describe('other formats', () => {
  it('formats prices, percentages, quantities and dates', () => {
    expect(formatPrice(186100, 'KRW')).toBe('186,100원');
    expect(formatPrice(349.456, 'USD')).toBe('$349.46');
    expect(formatPct(3.214)).toBe('+3.21%');
    expect(formatPct(-1.5)).toBe('-1.50%');
    expect(formatQuantity(0.4572)).toBe('0.4572');
    expect(formatQuantity(21)).toBe('21');
    expect(formatDate('2026-12-08' as ISODate)).toBe('12월 8일 (화)');
    expect(formatFullDate('2026-12-08' as ISODate)).toBe('2026년 12월 8일 (화)');
    expect(formatYmd('2026-12-08')).toBe('2026년 12월 8일');
    expect(formatYmd('soon')).toBe('soon');
  });

  it('regroups typed amounts', () => {
    expect(formatAmountInput('1234567')).toBe('1,234,567');
    expect(formatAmountInput('1,2a34')).toBe('1,234');
    expect(formatAmountInput('007')).toBe('7');
    expect(formatAmountInput('12.34567', { decimals: true })).toBe('12.3456');
  });
});

describe('formatWonCompact', () => {
  it('fits a calendar cell', () => {
    expect([3_800_000, 12_000, 8_500, 900, 125_000_000, -400_000].map(formatWonCompact)).toEqual([
      '380만',
      '1.2만',
      '8.5천',
      '900',
      '1.3억',
      '-40만',
    ]);
  });
});

describe('formatWonReading', () => {
  it('reads an amount in 만 units without rounding', () => {
    expect([19_000, 1_250_000, 3_800_000, 12_345_678, 120_000_000, 9_000].map(formatWonReading)).toEqual([
      '1만 9,000원',
      '125만원',
      '380만원',
      '1,234만 5,678원',
      '1억 2,000만원',
      '9,000원',
    ]);
  });
});

describe('formatMonthDay / formatQuoteWhen', () => {
  const now = new Date(2026, 11, 9, 15, 0);
  it('says the day, with the year only when it is not this year', () => {
    expect(formatMonthDay('2026-12-09', now)).toBe('12월 9일');
    expect(formatMonthDay('2025-12-31', now)).toBe('2025년 12월 31일');
    expect(formatMonthDay(new Date(2026, 0, 2, 9).toISOString(), now)).toBe('1월 2일');
    expect(formatMonthDay('nonsense', now)).toBe('nonsense');
  });

  it('gives a typed price its day and a fetched one its day and time', () => {
    const asOf = new Date(2026, 11, 8, 15, 30).toISOString();
    expect(formatQuoteWhen({ asOf, source: 'manual' }, now)).toBe('12월 8일');
    expect(formatQuoteWhen({ asOf: '2026-12-03', source: 'trade' }, now)).toBe('12월 3일');
    expect(formatQuoteWhen({ asOf, source: 'live' }, now)).toBe('12월 8일 15:30');
  });
});
