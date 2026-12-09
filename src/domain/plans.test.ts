import { describe, expect, it } from 'vitest';

import { appendEntry, draftFromPlan, duePlans, investQuantity, scheduledDate } from './plans';
import type { CategoryId, Entry, ISODate, MonthKey, RecurringPlan, TagId } from './types';

const today = '2026-12-08' as ISODate;
const dec = '2026-12' as MonthKey;
const salary: RecurringPlan = {
  id: 'salary',
  dayOfMonth: 25,
  active: true,
  template: { kind: 'income', amountKRW: 3_800_000, categoryId: 'income.salary' as CategoryId, tagIds: ['work' as TagId] },
};
const rent: RecurringPlan = {
  id: 'rent',
  dayOfMonth: 5,
  active: true,
  template: { kind: 'expense', amountKRW: 650_000, categoryId: 'expense.housing' as CategoryId, tagIds: [] },
};
const paused: RecurringPlan = { ...rent, id: 'paused', active: false };
const voo: RecurringPlan = {
  id: 'voo',
  dayOfMonth: 26,
  active: true,
  template: { kind: 'invest', symbol: 'VOO', amountKRW: 400_000, tagIds: [] },
};

describe('duePlans', () => {
  it('lists active plans not yet recorded this month, by day, flagging the ones whose day has come', () => {
    const due = duePlans([salary, paused, rent], [], today);
    expect(due.map((d) => [d.plan.id, d.isDue, d.scheduledDate])).toEqual([
      ['rent', true, '2026-12-05'],
      ['salary', false, '2026-12-25'],
    ]);
  });

  it('drops a plan once its entry for this month is in the ledger, and brings it back when deleted', () => {
    const draft = draftFromPlan(rent, dec, today, null)!;
    const ledger = appendEntry([], draft);
    expect(duePlans([rent], ledger, today)).toEqual([]);
    expect(duePlans([rent], [], today)).toHaveLength(1);
  });

  it('only counts an entry for the same month', () => {
    const november = draftFromPlan(rent, '2026-11' as MonthKey, today, null)!;
    expect(duePlans([rent], [november], today)).toHaveLength(1);
  });
});

describe('recording a plan is idempotent per (plan, month)', () => {
  it('a second tap does not add a second entry', () => {
    const draft = draftFromPlan(salary, dec, today, null)!;
    const once = appendEntry([], draft);
    const twice = appendEntry(once, draftFromPlan(salary, dec, today, null)!);
    expect(twice).toHaveLength(1);
  });

  it('dedupes on the plan-month even if the second draft was edited into a different id', () => {
    const first = draftFromPlan(salary, dec, today, null)!;
    const edited: Entry = { ...first, id: 'other-id', amountKRW: 4_000_000 } as Entry;
    expect(appendEntry([first], edited)).toEqual([first]);
  });

  it('still appends ordinary entries', () => {
    const a: Entry = { id: 'a', kind: 'expense', date: today, amountKRW: 1000, categoryId: 'expense.food' as CategoryId, tagIds: [] };
    const b: Entry = { ...a, id: 'b' };
    expect(appendEntry([a], b)).toEqual([a, b]);
  });
});

describe('draftFromPlan', () => {
  it('copies the category and tags of an income or expense plan', () => {
    expect(draftFromPlan(salary, dec, today, null)).toMatchObject({ kind: 'income', categoryId: 'income.salary', tagIds: ['work'] });
  });

  it('converts an invest plan amount to quantity at the current quote and FX', () => {
    const draft = draftFromPlan(voo, dec, today, { price: 662.89, currency: 'USD', fxRate: 1319.58 });
    expect(draft).toMatchObject({ kind: 'trade', side: 'buy', symbol: 'VOO', price: 662.89, fxRate: 1319.58, quantity: 0.4572 });
    expect(draft?.plan).toEqual({ planId: 'voo', month: dec });
  });

  it('needs pricing for an invest plan', () => {
    expect(draftFromPlan(voo, dec, today, null)).toBeNull();
  });

  it('dates the entry on the scheduled day, or today when confirmed early', () => {
    expect(draftFromPlan(rent, dec, today, null)?.date).toBe('2026-12-05');
    expect(draftFromPlan(salary, dec, today, null)?.date).toBe('2026-12-08');
  });
});

describe('investQuantity and scheduledDate', () => {
  it('buys whole shares for KRW listings and 4-decimal fractions for USD', () => {
    expect(investQuantity(500_000, 23_720, 1, 'KRW')).toBe(21);
    expect(investQuantity(10_000, 23_720, 1, 'KRW')).toBe(0);
    expect(investQuantity(400_000, 662.89, 1319.58, 'USD')).toBe(0.4572);
  });

  it('clamps day 31 to the end of a short month', () => {
    expect(scheduledDate('2027-02' as MonthKey, 31)).toBe('2027-02-28');
    expect(scheduledDate('2028-02' as MonthKey, 31)).toBe('2028-02-29');
  });
});
