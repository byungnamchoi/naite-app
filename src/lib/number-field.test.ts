import { describe, expect, it } from 'vitest';

import type { NumberField } from './number-field';
import { editText, groupedText, keyTarget, numberText, parseNumberText, stepBy, typedText, widestText } from './number-field';

const pct: NumberField = { kind: 'percent', min: -20, max: 30, step: 0.5, bigStep: 5 };
const won: NumberField = { kind: 'won', min: 0, max: 1e10, step: 50_000, bigStep: 500_000 };
const years: NumberField = { kind: 'integer', min: 1, max: 50, step: 1, bigStep: 5 };
const year: NumberField = { kind: 'year', min: 2026, max: 2046, step: 1, bigStep: 5 };

describe('parseNumberText', () => {
  it('reads a plain value of each kind', () => {
    expect(parseNumberText('7.5', pct, 7)).toEqual({ kind: 'ok', value: 7.5 });
    expect(parseNumberText('1,250,000', won, 0)).toEqual({ kind: 'ok', value: 1_250_000 });
    expect(parseNumberText('20', years, 10)).toEqual({ kind: 'ok', value: 20 });
    expect(parseNumberText('2036', year, 2030)).toEqual({ kind: 'ok', value: 2036 });
  });

  it('ignores the unit, spaces and full-width digits, and reads − as minus', () => {
    expect(parseNumberText(' 7 % ', pct, 0)).toEqual({ kind: 'ok', value: 7 });
    expect(parseNumberText('−3.5', pct, 0)).toEqual({ kind: 'ok', value: -3.5 });
    expect(parseNumberText('500,000원', won, 0)).toEqual({ kind: 'ok', value: 500_000 });
    expect(parseNumberText('２０년', years, 1)).toEqual({ kind: 'ok', value: 20 });
    expect(parseNumberText('2036년 말', year, 2030)).toEqual({ kind: 'ok', value: 2036 });
  });

  it('takes 만 and 억 in won', () => {
    expect(parseNumberText('50만', won, 0)).toEqual({ kind: 'ok', value: 500_000 });
    expect(parseNumberText('1.5억 원', won, 0)).toEqual({ kind: 'ok', value: 150_000_000 });
  });

  it('keeps one decimal of a percent', () => {
    expect(parseNumberText('7.25', pct, 0)).toEqual({ kind: 'ok', value: 7.3 });
    expect(parseNumberText('.5', pct, 0)).toEqual({ kind: 'ok', value: 0.5 });
    expect(parseNumberText('-0.04', pct, 1)).toEqual({ kind: 'ok', value: 0 });
    expect(Object.is(parseNumberText('-0.04', pct, 1).value, -0)).toBe(false);
  });

  it('clamps an out-of-range value to the nearest bound', () => {
    expect(parseNumberText('45', pct, 7)).toEqual({ kind: 'clamped', value: 30 });
    expect(parseNumberText('-50', pct, 7)).toEqual({ kind: 'clamped', value: -20 });
    expect(parseNumberText('0', years, 10)).toEqual({ kind: 'clamped', value: 1 });
    expect(parseNumberText('2100', year, 2030)).toEqual({ kind: 'clamped', value: 2046 });
    expect(parseNumberText('-1', won, 10)).toEqual({ kind: 'clamped', value: 0 });
  });

  it('keeps the previous value when there is nothing to read', () => {
    expect(parseNumberText('', pct, 7)).toEqual({ kind: 'empty', value: 7 });
    expect(parseNumberText('  원 ', won, 300_000)).toEqual({ kind: 'empty', value: 300_000 });
    expect(parseNumberText('abc', pct, 7)).toEqual({ kind: 'invalid', value: 7 });
    expect(parseNumberText('7.5.1', pct, 7)).toEqual({ kind: 'invalid', value: 7 });
    expect(parseNumberText('12.5', years, 10)).toEqual({ kind: 'invalid', value: 10 });
    expect(parseNumberText('20만만', won, 1)).toEqual({ kind: 'invalid', value: 1 });
    expect(parseNumberText('1e3', won, 1)).toEqual({ kind: 'invalid', value: 1 });
  });
});

describe('editText', () => {
  it('formats without the unit', () => {
    expect(editText(7, pct)).toBe('7');
    expect(editText(7.5, pct)).toBe('7.5');
    expect(editText(0.1 + 0.2, pct)).toBe('0.3');
    expect(editText(1_250_000, won)).toBe('1,250,000');
    expect(editText(2036, year)).toBe('2036');
  });

  it('round-trips through parse', () => {
    for (const [v, f] of [
      [-12.5, pct],
      [123_456_789, won],
      [37, years],
      [2040, year],
    ] as const) {
      expect(parseNumberText(editText(v, f), f, 0)).toEqual({ kind: 'ok', value: v });
    }
  });
});

describe('stepBy and keyTarget', () => {
  it('steps without float drift and stops at the bounds', () => {
    expect(stepBy(0.1, pct, 0.5)).toBe(0.6);
    expect(stepBy(29.8, pct, 0.5)).toBe(30);
    expect(stepBy(25_000, won, -50_000)).toBe(0);
    expect(stepBy(50, years, 1)).toBe(50);
  });

  it('maps the spinbutton keys', () => {
    expect(keyTarget('ArrowUp', 7, pct)).toBe(7.5);
    expect(keyTarget('ArrowDown', 7, pct)).toBe(6.5);
    expect(keyTarget('PageUp', 7, pct)).toBe(12);
    expect(keyTarget('PageDown', 2030, year)).toBe(2026);
    expect(keyTarget('Home', 2030, year)).toBe(2026);
    expect(keyTarget('End', 2030, year)).toBe(2046);
    expect(keyTarget('a', 7, pct)).toBeNull();
    expect(keyTarget('Enter', 7, pct)).toBeNull();
  });
});

describe('widestText', () => {
  it('is as wide as the widest bound, capped for won', () => {
    expect(widestText(pct)).toBe('-00.0');
    expect(widestText(years)).toBe('00');
    expect(widestText(year)).toBe('0000');
    expect(widestText(won)).toBe('00,000,000');
  });
});

describe('form number fields', () => {
  it('lets typing alone while focused: no regrouping, only what the field takes', () => {
    expect(typedText('1,2345', 'amount')).toBe('1,2345');
    expect(typedText('12a.5원', 'amount')).toBe('125');
    expect(typedText('1319.5867', 'decimal')).toBe('1319.5867');
    expect(typedText('1.2.34567', 'decimal')).toBe('1.2345');
  });

  it('groups on blur', () => {
    expect(groupedText('1234567', 'amount')).toBe('1,234,567');
    expect(groupedText('1,2a34', 'amount')).toBe('1,234');
    expect(groupedText('007', 'amount')).toBe('7');
    expect(groupedText('1319.58', 'decimal')).toBe('1,319.58');
    expect(groupedText('12.34567', 'decimal')).toBe('12.3456');
    expect(groupedText('1,2345', 'amount')).toBe('12,345');
  });

  it('shows a filled-in number the way a typed one ends up', () => {
    expect(numberText(1319.58, 'decimal')).toBe('1,319.58');
    expect(numberText(1319.5800048828, 'decimal')).toBe('1,319.58');
    expect(numberText(1500, 'decimal')).toBe('1,500');
    expect(numberText(0.4572, 'decimal')).toBe('0.4572');
    expect(numberText(185800, 'amount')).toBe('185,800');
    expect(numberText(23719.6, 'amount')).toBe('23,720');
    for (const n of [1319.58, 680, 0.4572, 1_250_000])
      expect(groupedText(numberText(n, 'decimal'), 'decimal')).toBe(numberText(n, 'decimal'));
  });
});
