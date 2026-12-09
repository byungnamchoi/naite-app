// Search and filter over the ledger. Within one facet any value matches (식비 or 교통);
// across facets all must match (식비 and 이번 달 and "점심").

import { addMonths, dateParts, daysInMonth, isoDate, monthOf, monthParts } from './dates';
import { tradeAmountKRW } from './portfolio';
import type { Taxonomy } from './taxonomy';
import type { CategoryId, Entry, EntryKind, Instrument, ISODate, TagId } from './types';

export type Period = { type: 'thisMonth' } | { type: 'lastMonth' } | { type: 'thisYear' } | { type: 'custom'; from: ISODate; to: ISODate };
export type PeriodType = Period['type'];

export type LedgerFilter = {
  text: string;
  kinds: EntryKind[];
  categoryIds: CategoryId[];
  tagIds: TagId[];
  period: Period | null;
};

export const EMPTY_FILTER: LedgerFilter = { text: '', kinds: [], categoryIds: [], tagIds: [], period: null };

/** Inclusive date range of a period, relative to today. */
export function periodRange(p: Period, today: ISODate): { from: ISODate; to: ISODate } {
  const month = monthOf(today);
  const lastDay = (m: typeof month) => {
    const { year, month: mo } = monthParts(m);
    return isoDate(year, mo, daysInMonth(year, mo));
  };
  switch (p.type) {
    case 'thisMonth':
      return { from: `${month}-01` as ISODate, to: lastDay(month) };
    case 'lastMonth': {
      const prev = addMonths(month, -1);
      return { from: `${prev}-01` as ISODate, to: lastDay(prev) };
    }
    case 'thisYear': {
      const { year } = dateParts(today);
      return { from: isoDate(year, 1, 1), to: isoDate(year, 12, 31) };
    }
    case 'custom':
      return p.from <= p.to ? { from: p.from, to: p.to } : { from: p.to, to: p.from };
  }
}

/** Case-, width- and space-insensitive form for matching Korean and Latin text alike. */
const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export type FilterContext = { taxonomy: Taxonomy; instruments: Record<string, Instrument>; today: ISODate };

/** The words an entry can be found by: memo, category or instrument, and tag names. */
function haystack(e: Entry, ctx: FilterContext): string {
  const what = e.kind === 'trade' ? `${ctx.instruments[e.symbol]?.name ?? ''} ${e.symbol}` : ctx.taxonomy.categoryName(e.categoryId);
  const tags = ctx.taxonomy.tagsOf(e.tagIds).map((t) => t.name);
  return fold([e.memo ?? '', what, ...tags].join(' '));
}

export function filterEntries(entries: readonly Entry[], f: LedgerFilter, ctx: FilterContext): Entry[] {
  const words = f.text.split(/\s+/).map(fold).filter(Boolean);
  const range = f.period ? periodRange(f.period, ctx.today) : null;
  return entries.filter((e) => {
    if (f.kinds.length > 0 && !f.kinds.includes(e.kind)) return false;
    if (f.categoryIds.length > 0 && (e.kind === 'trade' || !f.categoryIds.includes(e.categoryId))) return false;
    if (f.tagIds.length > 0 && !e.tagIds.some((t) => f.tagIds.includes(t))) return false;
    if (range && (e.date < range.from || e.date > range.to)) return false;
    if (words.length > 0) {
      const hay = haystack(e, ctx);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export type Totals = { count: number; income: number; expense: number; invested: number; leftover: number };

/**
 * Count and sums of a set of entries, as the monthly flow counts them: invested is
 * net (buys − sells), leftover is income − expense − invested.
 */
export function totals(entries: readonly Entry[]): Totals {
  const t: Totals = { count: entries.length, income: 0, expense: 0, invested: 0, leftover: 0 };
  for (const e of entries) {
    if (e.kind === 'income') t.income += e.amountKRW;
    else if (e.kind === 'expense') t.expense += e.amountKRW;
    else t.invested += (e.side === 'buy' ? 1 : -1) * tradeAmountKRW(e);
  }
  t.leftover = t.income - t.expense - t.invested;
  return t;
}

/** One removable chip per active value, in reading order. */
export type FilterChip =
  | { facet: 'text' }
  | { facet: 'period' }
  | { facet: 'kind'; value: EntryKind }
  | { facet: 'category'; value: CategoryId }
  | { facet: 'tag'; value: TagId };

export function filterChips(f: LedgerFilter): FilterChip[] {
  return [
    ...(f.text.trim() ? [{ facet: 'text' } as const] : []),
    ...(f.period ? [{ facet: 'period' } as const] : []),
    ...f.kinds.map((value) => ({ facet: 'kind', value }) as const),
    ...f.categoryIds.map((value) => ({ facet: 'category', value }) as const),
    ...f.tagIds.map((value) => ({ facet: 'tag', value }) as const),
  ];
}

export function removeChip(f: LedgerFilter, c: FilterChip): LedgerFilter {
  switch (c.facet) {
    case 'text':
      return { ...f, text: '' };
    case 'period':
      return { ...f, period: null };
    case 'kind':
      return { ...f, kinds: f.kinds.filter((k) => k !== c.value) };
    case 'category':
      return { ...f, categoryIds: f.categoryIds.filter((k) => k !== c.value) };
    case 'tag':
      return { ...f, tagIds: f.tagIds.filter((k) => k !== c.value) };
  }
}

/** Adds the value when absent, removes it when present. */
export const toggle = <T>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
