import { describe, expect, it } from 'vitest';

import { defaultInstrument, quickChoices } from './instrument-choices';
import type { CategoryId, Entry, ISODate, Instrument, TradeEntry } from './types';

let n = 0;
const trade = (date: string, symbol: string): TradeEntry => ({
  id: `t${++n}`,
  kind: 'trade',
  date: date as ISODate,
  symbol,
  side: 'buy',
  quantity: 1,
  price: 100,
  currency: 'KRW',
  fxRate: 1,
  tagIds: [],
});
const expense = (date: string): Entry => ({
  id: `e${++n}`,
  kind: 'expense',
  date: date as ISODate,
  amountKRW: 1000,
  categoryId: 'expense.food' as CategoryId,
  tagIds: [],
});
const inst = (symbol: string): Instrument => ({ symbol, name: symbol, currency: 'KRW', kind: 'stock' });
const book = (...symbols: string[]) => Object.fromEntries(symbols.map((s) => [s, inst(s)]));
const order = (list: Instrument[]) => list.map((i) => i.symbol);

describe('quick instrument choices', () => {
  it('puts the most recently traded first', () => {
    const instruments = book('A', 'B', 'C');
    const entries = [trade('2026-10-01', 'A'), trade('2026-12-01', 'C'), trade('2026-11-01', 'B')];
    expect(order(quickChoices(instruments, entries))).toEqual(['C', 'B', 'A']);
  });

  it('uses each instrument’s latest trade, and recording order breaks a same-day tie', () => {
    const instruments = book('A', 'B');
    const entries = [trade('2026-12-01', 'A'), trade('2026-12-05', 'B'), trade('2026-12-05', 'A')];
    expect(order(quickChoices(instruments, entries))).toEqual(['A', 'B']);
  });

  it('lists never-traded instruments after, newest added first', () => {
    const instruments = book('OLD', 'TRADED', 'NEW');
    expect(order(quickChoices(instruments, [trade('2026-01-01', 'TRADED')]))).toEqual(['TRADED', 'NEW', 'OLD']);
  });

  it('ignores cash entries and trades of instruments that were removed', () => {
    const instruments = book('A');
    expect(order(quickChoices(instruments, [expense('2026-12-08'), trade('2026-12-08', 'GONE')]))).toEqual(['A']);
  });

  it('is empty with no instruments', () => {
    expect(quickChoices({}, [trade('2026-12-08', 'A')])).toEqual([]);
  });
});

describe('default instrument for a new trade', () => {
  const instruments = book('A', 'B', 'C');
  const entries = [trade('2026-11-01', 'A'), trade('2026-12-01', 'B')];

  it('is the one asked for when it exists', () => {
    expect(defaultInstrument(instruments, entries, 'C')).toBe('C');
  });

  it('is the last traded otherwise', () => {
    expect(defaultInstrument(instruments, entries)).toBe('B');
    expect(defaultInstrument(instruments, entries, 'MISSING')).toBe('B');
  });

  it('is the newest added when nothing was traded, and null when there is nothing', () => {
    expect(defaultInstrument(instruments, [])).toBe('C');
    expect(defaultInstrument({}, [])).toBeNull();
  });
});
