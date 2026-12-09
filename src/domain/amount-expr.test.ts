import { describe, expect, it } from 'vitest';

import { evaluateAmount, formatExpression } from './amount-expr';

describe('evaluateAmount', () => {
  it('reads a plain amount the way the old field did', () => {
    expect(evaluateAmount('12,000')).toEqual({ value: 12_000, isExpression: false });
    expect(evaluateAmount(' 50,000원 ')).toEqual({ value: 50_000, isExpression: false });
  });

  it('applies × and ÷ before + and −', () => {
    expect(evaluateAmount('12000+3500*2')).toEqual({ value: 19_000, isExpression: true });
    expect(evaluateAmount('12,000+3,500×2')).toEqual({ value: 19_000, isExpression: true });
    expect(evaluateAmount('100−20÷4')).toEqual({ value: 95, isExpression: true });
    expect(evaluateAmount('2×3+4×5−6')).toEqual({ value: 20, isExpression: true });
    expect(evaluateAmount('48000/3')).toEqual({ value: 16_000, isExpression: true });
  });

  it('rounds to whole won', () => {
    expect(evaluateAmount('10000÷3')).toEqual({ value: 3_333, isExpression: true });
  });

  it('rejects division by zero, negative results and malformed input', () => {
    expect(evaluateAmount('5000÷0')).toEqual({ error: 'divideByZero' });
    expect(evaluateAmount('1000−5000')).toEqual({ error: 'negative' });
    expect(evaluateAmount('')).toEqual({ error: 'empty' });
    expect(evaluateAmount('abc')).toEqual({ error: 'invalid' });
    expect(evaluateAmount('-5000')).toEqual({ error: 'invalid' });
    expect(evaluateAmount('12++3')).toEqual({ error: 'invalid' });
    expect(evaluateAmount('12000+')).toEqual({ error: 'incomplete' });
  });

  it('never hands back a non-finite number', () => {
    const huge = evaluateAmount(`${'9'.repeat(400)}×${'9'.repeat(400)}`);
    expect('value' in huge && !Number.isFinite(huge.value)).toBe(false);
  });

  it('previews while typing by ignoring a trailing operator', () => {
    expect(evaluateAmount('12000+', { partial: true })).toEqual({ value: 12_000, isExpression: false });
    expect(evaluateAmount('12000+3500×', { partial: true })).toEqual({ value: 15_500, isExpression: true });
  });
});

describe('formatExpression', () => {
  it('groups digits per number and shows typographic operators', () => {
    expect(formatExpression('12000+3500*2')).toBe('12,000+3,500×2');
    expect(formatExpression('1000000-20000/4')).toBe('1,000,000−20,000÷4');
    expect(formatExpression('007,5원')).toBe('75');
  });

  it('while typing, shows operators but leaves digits and commas as typed', () => {
    expect(formatExpression('1,2000+3500*2', { group: false })).toBe('1,2000+3500×2');
    expect(formatExpression('1,2000+3500×2')).toBe('12,000+3,500×2');
  });
});
