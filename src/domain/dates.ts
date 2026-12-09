import type { ISODate, MonthKey } from './types';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isoDate(year: number, month: number, day: number): ISODate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}` as ISODate;
}

export function parseISODate(s: string): ISODate | null {
  const m = DATE_RE.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return s as ISODate;
}

export function parseMonthKey(s: string): MonthKey | null {
  const m = MONTH_RE.exec(s);
  if (!m) return null;
  const mo = Number(m[2]);
  return mo >= 1 && mo <= 12 ? (s as MonthKey) : null;
}

/** Local calendar date of a JS Date. */
export function toISODate(d: Date): ISODate {
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function dateParts(date: ISODate): { year: number; month: number; day: number } {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) };
}

export function monthKey(year: number, month: number): MonthKey {
  return `${pad(year, 4)}-${pad(month)}` as MonthKey;
}

export function monthOf(date: ISODate): MonthKey {
  return date.slice(0, 7) as MonthKey;
}

export function monthParts(m: MonthKey): { year: number; month: number } {
  return { year: Number(m.slice(0, 4)), month: Number(m.slice(5, 7)) };
}

export function addMonths(m: MonthKey, n: number): MonthKey {
  const { year, month } = monthParts(m);
  const index = year * 12 + (month - 1) + n;
  return monthKey(Math.floor(index / 12), (index % 12) + 1);
}

export function addDays(date: ISODate, n: number): ISODate {
  const { year, month, day } = dateParts(date);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return isoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** The last `count` months ending at `end`, oldest first. */
export function monthsEnding(end: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => addMonths(end, i - count + 1));
}

/** Weekday 0 (Sun) .. 6 (Sat). */
export function weekday(date: ISODate): number {
  const { year, month, day } = dateParts(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}
