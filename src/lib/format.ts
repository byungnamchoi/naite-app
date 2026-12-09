import { CURRENCY_DECIMALS } from '@/domain/categories';
import { dateParts, monthParts, weekday } from '@/domain/dates';
import type { Currency, ISODate, MonthKey } from '@/domain/types';

export const MASK = '•••••';

const groupDigits = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function formatNumber(n: number, decimals = 0): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const isZero = Number(fixed) === 0;
  return `${n < 0 && !isZero ? '-' : ''}${groupDigits(int)}${frac ? `.${frac}` : ''}`;
}

const signOf = (n: number, sign: boolean) => (sign && Math.round(n) > 0 ? '+' : '');

/** 1234567 → "1,234,567원" */
export const formatWon = (n: number, { sign = false } = {}) => `${signOf(n, sign)}${formatNumber(Math.round(n))}원`;

/** 345,600,000 → "3억 4,560만원"; below 1만 the exact amount. The two largest units at most. */
export function formatWonKorean(n: number): string {
  if (Math.abs(n) < 1e4) return formatWon(n);
  const man = Math.round(Math.abs(n) / 1e4);
  const units = [
    [Math.floor(man / 1e8), '조'],
    [Math.floor((man % 1e8) / 1e4), '억'],
    [man % 1e4, '만'],
  ] as const;
  const first = units.findIndex(([q]) => q > 0);
  const shown = units.slice(first, first + 2).filter(([q]) => q > 0);
  return `${n < 0 ? '-' : ''}${shown.map(([q, label]) => `${formatNumber(q)}${label}`).join(' ')}원`;
}

/** Axis labels: "3.4억", "4,560만", "0". */
export function formatWonShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e12) return `${sign}${trim(a / 1e12)}조`;
  if (a >= 1e8) return `${sign}${trim(a / 1e8)}억`;
  if (a >= 1e4) return `${sign}${formatNumber(Math.round(a / 1e4))}만`;
  return `${sign}${formatNumber(Math.round(a))}`;
}
const trim = (x: number) => (x >= 10 ? formatNumber(Math.round(x)) : String(Math.round(x * 10) / 10));

/** An amount read in 만 units without rounding, under the amount field: "1만 9,000원", "125만원", "1억 2,000만원". */
export function formatWonReading(n: number): string {
  const a = Math.round(Math.abs(n));
  if (a < 1e4) return formatWon(n);
  const parts = [
    [Math.floor(a / 1e12), '조'],
    [Math.floor((a % 1e12) / 1e8), '억'],
    [Math.floor((a % 1e8) / 1e4), '만'],
    [a % 1e4, ''],
  ] as const;
  const text = parts
    .filter(([q]) => q > 0)
    .map(([q, unit]) => `${formatNumber(q)}${unit}`)
    .join(' ');
  return `${n < 0 ? '-' : ''}${text}원`;
}

/** A calendar cell's amount: "380만", "1.2만", "8.5천", "900". Always short enough for a seventh of a phone. */
export function formatWonCompact(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e8) return `${sign}${trim(a / 1e8)}억`;
  if (a >= 1e4) return `${sign}${trim(a / 1e4)}만`;
  if (a >= 1e3) return `${sign}${trim(a / 1e3)}천`;
  return `${sign}${Math.round(a)}`;
}

export const formatPct = (n: number, { sign = true } = {}) => `${sign && n > 0.005 ? '+' : ''}${formatNumber(n, 2)}%`;

export function formatPrice(price: number, currency: Currency): string {
  return currency === 'KRW' ? formatWon(price) : `$${formatNumber(price, CURRENCY_DECIMALS.USD)}`;
}

/** Up to 4 decimals, trailing zeros dropped. */
export const formatQuantity = (q: number) => formatNumber(q, 4).replace(/\.?0+$/, '');

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
export function formatDate(d: ISODate): string {
  const { month, day } = dateParts(d);
  return `${month}월 ${day}일 (${WEEKDAYS[weekday(d)]})`;
}

/** "2026년 12월 8일 (화)": a date the user picks, shown in full. */
export function formatFullDate(d: ISODate): string {
  return `${dateParts(d).year}년 ${formatDate(d)}`;
}

/** "2026-12-08" → "2026년 12월 8일", for dates that come from data files and config. Anything else is returned as is. */
export function formatYmd(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : ymd;
}

export function formatMonth(m: MonthKey, { withYear = true } = {}): string {
  const { year, month } = monthParts(m);
  return withYear ? `${year}년 ${month}월` : `${month}월`;
}

/** "12/8 15:30" in local time. */
export function formatAsOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

/** "12월 9일", with the year when it is not `now`'s ("2025년 12월 9일"). Takes a date or a timestamp. */
export function formatMonthDay(iso: string, now: Date = new Date()): string {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const d = ymd ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}년 ${md}`;
}

/**
 * When a price or rate is from: the day for one typed in or taken from a trade ("12월 9일"),
 * the day and time for one fetched, since a market price moves within the day ("12월 9일 15:30").
 */
export function formatQuoteWhen(q: { asOf: string; source: 'live' | 'manual' | 'trade' }, now: Date = new Date()): string {
  const day = formatMonthDay(q.asOf, now);
  return q.source === 'live' ? `${day} ${formatAsOf(q.asOf).split(' ')[1] ?? ''}`.trim() : day;
}

/** Keeps digits (and one dot when `decimals`), regrouped for display while typing. */
export function formatAmountInput(text: string, { decimals = false } = {}): string {
  const cleaned = text.replace(decimals ? /[^\d.]/g : /\D/g, '');
  const [int, ...rest] = cleaned.split('.');
  const intPart = groupDigits(int.replace(/^0+(?=\d)/, ''));
  return decimals && rest.length > 0 ? `${intPart}.${rest.join('').slice(0, 4)}` : intPart;
}
