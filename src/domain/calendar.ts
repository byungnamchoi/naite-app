// Day-level views of the ledger: the month grid, per-day totals, and the
// list grouped by month and day.

import { addDays, addMonths, dateParts, daysInMonth, isoDate, monthOf, monthParts, weekday } from './dates';
import type { Totals } from './filter';
import { totals } from './filter';
import type { Entry, ISODate, MonthKey } from './types';

/** Weeks of a month, Sunday first; days outside the month are null. */
export function monthWeeks(month: MonthKey): (ISODate | null)[][] {
  const { year, month: m } = monthParts(month);
  const first = isoDate(year, m, 1);
  const cells: (ISODate | null)[] = [
    ...Array.from({ length: weekday(first) }, () => null),
    ...Array.from({ length: daysInMonth(year, m) }, (_, i) => isoDate(year, m, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Totals for each day of `month` that has entries. */
export function dayTotals(entries: readonly Entry[], month: MonthKey): Map<ISODate, Totals> {
  const byDay = new Map<ISODate, Entry[]>();
  for (const e of entries) {
    if (monthOf(e.date) !== month) continue;
    const list = byDay.get(e.date);
    if (list) list.push(e);
    else byDay.set(e.date, [e]);
  }
  return new Map([...byDay].map(([d, list]) => [d, totals(list)]));
}

export type CalendarKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End' | 'PageUp' | 'PageDown';

/** Where keyboard focus goes from `date` (the ARIA date-grid keys). PageUp/PageDown change month, clamping the day. */
export function stepDate(date: ISODate, key: CalendarKey): ISODate {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return addDays(date, -weekday(date));
    case 'End':
      return addDays(date, 6 - weekday(date));
    case 'PageUp':
    case 'PageDown': {
      const target = addMonths(monthOf(date), key === 'PageUp' ? -1 : 1);
      const { year, month } = monthParts(target);
      return isoDate(year, month, Math.min(dateParts(date).day, daysInMonth(year, month)));
    }
  }
}

export type DayGroup = { date: ISODate; entries: Entry[]; totals: Totals };
export type MonthGroup = { month: MonthKey; days: DayGroup[]; totals: Totals };

/**
 * Newest first, by month and then by day. Within a day the entry added last comes
 * first. One pass after the sort, so thousands of entries stay cheap.
 */
export function groupByMonthAndDay(entries: readonly Entry[]): MonthGroup[] {
  const sorted = [...entries].reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const months: { month: MonthKey; days: { date: ISODate; entries: Entry[] }[] }[] = [];
  for (const e of sorted) {
    const month = monthOf(e.date);
    let m = months[months.length - 1];
    if (m?.month !== month) months.push((m = { month, days: [] }));
    const d = m.days[m.days.length - 1];
    if (d?.date === e.date) d.entries.push(e);
    else m.days.push({ date: e.date, entries: [e] });
  }
  return months.map((m) => ({
    month: m.month,
    days: m.days.map((d) => ({ ...d, totals: totals(d.entries) })),
    totals: totals(m.days.flatMap((d) => d.entries)),
  }));
}
