import { describe, expect, it } from 'vitest';

import { cashBalance, monthlyCashflow, netWorth } from './cashflow';
import type { CategoryId, Entry, ISODate, MonthKey } from './types';

const d = (s: string) => s as ISODate;
const c = (s: string) => s as CategoryId;
const entries: Entry[] = [
  { id: '1', kind: 'income', date: d('2026-11-25'), amountKRW: 3_000_000, categoryId: c('income.salary'), tagIds: [] },
  { id: '2', kind: 'income', date: d('2026-11-15'), amountKRW: 200_000, categoryId: c('income.side'), tagIds: [] },
  { id: '3', kind: 'expense', date: d('2026-11-03'), amountKRW: 900_000, categoryId: c('expense.food'), tagIds: [] },
  {
    id: '4',
    kind: 'trade',
    date: d('2026-11-26'),
    symbol: 'A',
    side: 'buy',
    quantity: 10,
    price: 50_000,
    currency: 'KRW',
    fxRate: 1,
    tagIds: [],
  },
  {
    id: '5',
    kind: 'trade',
    date: d('2026-11-27'),
    symbol: 'VOO',
    side: 'buy',
    quantity: 1,
    price: 100,
    currency: 'USD',
    fxRate: 1300,
    tagIds: [],
  },
  {
    id: '6',
    kind: 'trade',
    date: d('2026-12-02'),
    symbol: 'A',
    side: 'sell',
    quantity: 2,
    price: 60_000,
    currency: 'KRW',
    fxRate: 1,
    tagIds: [],
  },
  { id: '7', kind: 'expense', date: d('2026-12-05'), amountKRW: 650_000, categoryId: c('expense.housing'), tagIds: [] },
];

describe('monthlyCashflow', () => {
  it('sums income by category, expenses and net buys per month', () => {
    const nov = monthlyCashflow(entries).get('2026-11' as MonthKey)!;
    expect(nov.income[c('income.salary')]).toBe(3_000_000);
    expect(nov.income[c('income.side')]).toBe(200_000);
    expect(nov.incomeTotal).toBe(3_200_000);
    expect(nov.expense).toBe(900_000);
    expect(nov.invested).toBe(500_000 + 130_000);
    expect(nov.leftover).toBe(3_200_000 - 900_000 - 630_000);
  });

  it('counts a sell as negative investment for its month', () => {
    const dec = monthlyCashflow(entries).get('2026-12' as MonthKey)!;
    expect(dec.invested).toBe(-120_000);
    expect(dec.leftover).toBe(-650_000 + 120_000);
  });
});

describe('cashBalance and netWorth', () => {
  it('is opening cash + income − expense − buys + sells', () => {
    const expected = 1_000_000 + 3_200_000 - 900_000 - 650_000 - 500_000 - 130_000 + 120_000;
    expect(cashBalance(1_000_000, entries)).toBe(expected);
    expect(netWorth(expected, 5_000_000)).toBe(expected + 5_000_000);
  });
});
