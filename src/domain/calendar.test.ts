import { describe, expect, it } from 'vitest';

import { dayTotals, groupByMonthAndDay, monthWeeks, stepDate } from './calendar';
import { totals } from './filter';
import { NAMES } from './fixtures/names';
import { sampleData } from './sample';
import type { CategoryId, Entry, ISODate, MonthKey } from './types';

const d = (s: string) => s as ISODate;
const food = 'expense.food' as CategoryId;

describe('monthWeeks', () => {
  it('lays out December 2026 from Tuesday the 1st, Sunday first, padded with blanks', () => {
    const weeks = monthWeeks('2026-12' as MonthKey);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeks[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
  it('handles February of a leap year starting on a Sunday', () => {
    const weeks = monthWeeks('2032-02' as MonthKey);
    expect(weeks[0][0]).toBe('2032-02-01');
    expect(weeks.flat().filter(Boolean)).toHaveLength(29);
  });
});

describe('dayTotals', () => {
  it('sums income, expense, net investing and the count per day of one month', () => {
    const entries: Entry[] = [
      { id: '1', kind: 'income', date: d('2026-12-08'), amountKRW: 3_800_000, categoryId: 'income.salary' as CategoryId, tagIds: [] },
      { id: '2', kind: 'expense', date: d('2026-12-08'), amountKRW: 12_000, categoryId: food, tagIds: [] },
      {
        id: '3',
        kind: 'trade',
        date: d('2026-12-08'),
        symbol: 'A',
        side: 'buy',
        quantity: 1,
        price: 50_000,
        currency: 'KRW',
        fxRate: 1,
        tagIds: [],
      },
      { id: '4', kind: 'expense', date: d('2026-12-09'), amountKRW: 5_000, categoryId: food, tagIds: [] },
      { id: '5', kind: 'expense', date: d('2026-11-30'), amountKRW: 7_000, categoryId: food, tagIds: [] },
    ];
    const t = dayTotals(entries, '2026-12' as MonthKey);
    expect(t.get(d('2026-12-08'))).toEqual({ count: 3, income: 3_800_000, expense: 12_000, invested: 50_000, leftover: 3_738_000 });
    expect(t.get(d('2026-12-09'))?.count).toBe(1);
    expect(t.has(d('2026-11-30'))).toBe(false);
  });
});

describe('stepDate', () => {
  it('moves by day and week across month edges', () => {
    expect(stepDate(d('2026-12-01'), 'ArrowLeft')).toBe('2026-11-30');
    expect(stepDate(d('2026-12-31'), 'ArrowRight')).toBe('2027-01-01');
    expect(stepDate(d('2026-12-03'), 'ArrowUp')).toBe('2026-11-26');
    expect(stepDate(d('2026-12-29'), 'ArrowDown')).toBe('2027-01-05');
  });
  it('goes to the start and end of the week, and to the same day of the next month, clamped', () => {
    expect(stepDate(d('2026-12-08'), 'Home')).toBe('2026-12-06');
    expect(stepDate(d('2026-12-08'), 'End')).toBe('2026-12-12');
    expect(stepDate(d('2027-01-31'), 'PageDown')).toBe('2027-02-28');
    expect(stepDate(d('2026-12-08'), 'PageUp')).toBe('2026-11-08');
  });
});

describe('groupByMonthAndDay', () => {
  it('groups newest first by month and day, with the entry added last on top', () => {
    const entries: Entry[] = [
      { id: 'a', kind: 'expense', date: d('2026-11-03'), amountKRW: 1, categoryId: food, tagIds: [] },
      { id: 'b', kind: 'expense', date: d('2026-12-08'), amountKRW: 2, categoryId: food, tagIds: [] },
      { id: 'c', kind: 'expense', date: d('2026-12-01'), amountKRW: 3, categoryId: food, tagIds: [] },
      { id: 'd', kind: 'expense', date: d('2026-12-08'), amountKRW: 4, categoryId: food, tagIds: [] },
    ];
    const groups = groupByMonthAndDay(entries);
    expect(groups.map((g) => [g.month, g.days.map((x) => [x.date, x.entries.map((e) => e.id)])])).toEqual([
      [
        '2026-12',
        [
          ['2026-12-08', ['d', 'b']],
          ['2026-12-01', ['c']],
        ],
      ],
      ['2026-11', [['2026-11-03', ['a']]]],
    ]);
    expect(groups[0].totals.expense).toBe(9);
    expect(groups[0].days[0].totals.expense).toBe(6);
  });

  it('keeps every entry and stays fast for a few thousand', () => {
    const data = sampleData(d('2026-12-08'), NAMES);
    const many = Array.from({ length: 40 }, (_, k) => data.entries.map((e) => ({ ...e, id: `${e.id}-${k}` }))).flat();
    const t0 = performance.now();
    const groups = groupByMonthAndDay(many);
    const ms = performance.now() - t0;
    expect(groups.flatMap((g) => g.days.flatMap((x) => x.entries))).toHaveLength(many.length);
    expect(groups.reduce((acc, g) => acc + g.totals.count, 0)).toBe(many.length);
    expect(totals(many).expense).toBe(groups.reduce((acc, g) => acc + g.totals.expense, 0));
    expect(ms).toBeLessThan(200);
  });
});
