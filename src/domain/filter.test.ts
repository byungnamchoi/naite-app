import { describe, expect, it } from 'vitest';

import { EMPTY_FILTER, filterChips, filterEntries, periodRange, removeChip, toggle, totals } from './filter';
import type { LedgerFilter } from './filter';
import { NAMES } from './fixtures/names';
import { sampleData } from './sample';
import { addCategory, taxonomy } from './taxonomy';
import type { CategoryId, Entry, ISODate, TagId } from './types';

const today = '2026-12-08' as ISODate;
const data = sampleData(today, NAMES);
const ctx = { taxonomy: taxonomy(data.categories, data.tags), instruments: data.instruments, today };
// December's 10th and 21st are after today, so each monthly sample row appears 11 times.
const MONTHS = 11;
const run = (patch: Partial<LedgerFilter>) => filterEntries(data.entries, { ...EMPTY_FILTER, ...patch }, ctx);

describe('periodRange', () => {
  it('resolves presets against today', () => {
    expect(periodRange({ type: 'thisMonth' }, today)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange({ type: 'lastMonth' }, '2027-01-15' as ISODate)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange({ type: 'lastMonth' }, '2026-03-31' as ISODate)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange({ type: 'thisYear' }, today)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
  it('accepts a custom range in either order', () => {
    const r = { from: '2026-11-30' as ISODate, to: '2026-11-01' as ISODate };
    expect(periodRange({ type: 'custom', ...r }, today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
});

describe('filterEntries', () => {
  it('passes everything through an empty filter', () => {
    expect(run({})).toHaveLength(data.entries.length);
  });

  it('finds by memo, category name, tag name and instrument, ignoring spaces and case', () => {
    expect(run({ text: '교통 카드' }).every((e) => e.memo === '교통카드')).toBe(true);
    expect(run({ text: '교통 카드' })).toHaveLength(MONTHS);
    expect(run({ text: '식비' }).every((e) => e.kind === 'expense' && e.categoryId === 'expense.food')).toBe(true);
    expect(run({ text: '데이트' })).toHaveLength(MONTHS);
    expect(run({ text: 'voo' }).every((e) => e.kind === 'trade' && e.symbol === 'VOO')).toBe(true);
    expect(run({ text: 'vanguard' }).length).toBeGreaterThan(0);
    expect(run({ text: '없는말' })).toEqual([]);
  });

  it('needs every word of the query', () => {
    expect(run({ text: '교통카드 출퇴근' })).toHaveLength(MONTHS);
    expect(run({ text: '교통카드 데이트' })).toHaveLength(0);
  });

  it('ORs within a facet and ANDs across facets', () => {
    const food = 'expense.food' as CategoryId;
    const transport = 'expense.transport' as CategoryId;
    expect(run({ categoryIds: [food, transport] })).toHaveLength(
      run({ categoryIds: [food] }).length + run({ categoryIds: [transport] }).length,
    );
    const dec = run({ categoryIds: [food], period: { type: 'thisMonth' } });
    expect(dec.every((e) => e.date.startsWith('2026-12'))).toBe(true);
    expect(run({ kinds: ['income', 'trade'] }).every((e) => e.kind !== 'expense')).toBe(true);
  });

  it('a category filter leaves trades out; a tag filter matches any of its tags', () => {
    expect(run({ categoryIds: ['expense.food' as CategoryId] }).some((e) => e.kind === 'trade')).toBe(false);
    const both = run({ tagIds: ['sample-tag-commute', 'sample-tag-date'] as TagId[] });
    expect(both).toHaveLength(2 * MONTHS);
  });

  it('finds an entry tagged with a tag created later', () => {
    const categories = addCategory(data.categories, { id: 'c1' as CategoryId, kind: 'expense', name: '카페' });
    const e: Entry = { id: 'new', kind: 'expense', date: today, amountKRW: 4_500, categoryId: 'c1' as CategoryId, tagIds: ['t' as TagId] };
    const tax = taxonomy(categories, [...data.tags, { id: 't' as TagId, name: '회사', color: 'blue' }]);
    const found = filterEntries([...data.entries, e], { ...EMPTY_FILTER, text: '회사' }, { ...ctx, taxonomy: tax });
    expect(found.map((x) => x.id)).toEqual(['new']);
    expect(filterEntries([...data.entries, e], { ...EMPTY_FILTER, tagIds: ['t' as TagId] }, { ...ctx, taxonomy: tax })).toEqual([e]);
  });
});

describe('totals', () => {
  it('sums income, expense and net investing, and what is left', () => {
    const d = (s: string) => s as ISODate;
    const c = (s: string) => s as CategoryId;
    const entries: Entry[] = [
      { id: '1', kind: 'income', date: d('2026-12-01'), amountKRW: 1000, categoryId: c('income.salary'), tagIds: [] },
      { id: '2', kind: 'expense', date: d('2026-12-01'), amountKRW: 300, categoryId: c('expense.food'), tagIds: [] },
      {
        id: '3',
        kind: 'trade',
        date: d('2026-12-01'),
        symbol: 'A',
        side: 'buy',
        quantity: 2,
        price: 100,
        currency: 'KRW',
        fxRate: 1,
        tagIds: [],
      },
      {
        id: '4',
        kind: 'trade',
        date: d('2026-12-01'),
        symbol: 'A',
        side: 'sell',
        quantity: 1,
        price: 50,
        currency: 'KRW',
        fxRate: 1,
        tagIds: [],
      },
    ];
    expect(totals(entries)).toEqual({ count: 4, income: 1000, expense: 300, invested: 150, leftover: 550 });
  });
});

describe('chips', () => {
  it('lists one chip per active value and removes exactly that one', () => {
    const f: LedgerFilter = {
      text: '점심',
      kinds: ['expense'],
      categoryIds: ['expense.food' as CategoryId],
      tagIds: ['t1', 't2'] as TagId[],
      period: { type: 'thisMonth' },
    };
    const chips = filterChips(f);
    expect(chips.map((c) => c.facet)).toEqual(['text', 'period', 'kind', 'category', 'tag', 'tag']);
    expect(removeChip(f, chips[5]).tagIds).toEqual(['t1']);
    expect(removeChip(f, chips[0]).text).toBe('');
    expect(filterChips(chips.reduce(removeChip, f))).toEqual([]);
    expect(filterChips(EMPTY_FILTER)).toEqual([]);
  });

  it('toggles a value in and out', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
  });
});
