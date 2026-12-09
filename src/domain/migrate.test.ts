import { describe, expect, it } from 'vitest';

import { categoryTotals, monthlyCashflow } from './cashflow';
import V1_BLOB from './fixtures/ledger-v1-sample.json';
import { NAMES } from './fixtures/names';
import { LEDGER_VERSION, migrateLedger } from './migrate';
import { holdings } from './portfolio';
import { taxonomy } from './taxonomy';
import type { CategoryId, Entry } from './types';
import { parseLedgerData } from './validate';

/**
 * A real v1 blob: `{ state, version: 1 }` exactly as zustand persisted it, made from
 * the v1 sample generator before the v2 schema existed (12 months, 123 entries).
 */
const V1 = structuredClone(V1_BLOB) as unknown as {
  state: { entries: Record<string, unknown>[]; plans: { template: Record<string, unknown> }[]; lastUsed: unknown };
  version: number;
};

/** The v2 load path the store runs: migrate, then validate. */
const load = (state: unknown, version: number) => parseLedgerData(migrateLedger(state, version, NAMES), NAMES);

describe('migrateLedger v1 → v2 on the persisted sample blob', () => {
  const { data, dropped } = load(V1.state, V1.version);

  it('keeps every entry, plan, instrument and quote', () => {
    expect(V1.version).toBe(1);
    expect(LEDGER_VERSION).toBe(2);
    expect(dropped).toBe(0);
    expect(data.entries).toHaveLength(V1.state.entries.length);
    expect(data.entries.map((e) => e.id)).toEqual(V1.state.entries.map((e) => e.id));
    expect(data.plans).toHaveLength(V1.state.plans.length);
  });

  it('keeps the totals per category: v1 key k becomes id <kind>.k with the same sum', () => {
    const before = new Map<string, number>();
    for (const e of V1.state.entries) {
      if (e.kind === 'trade') continue;
      const id = `${e.kind}.${e.category}`;
      before.set(id, (before.get(id) ?? 0) + (e.amountKRW as number));
    }
    const after = categoryTotals(data.entries);
    expect(Object.fromEntries(after)).toEqual(Object.fromEntries(before));
    // And the names are the defaults, so the screen reads the same.
    const tax = taxonomy(data.categories, data.tags);
    expect(tax.categoryName('expense.food' as CategoryId)).toBe('식비');
  });

  it('leaves the monthly flow and holdings untouched', () => {
    // Totals and trades never read the category, so the v1 rows can be measured directly.
    const v1 = V1.state.entries as unknown as Entry[];
    const flow = (es: readonly Entry[]) => [...monthlyCashflow(es).values()].map((f) => [f.month, f.incomeTotal, f.expense, f.invested]);
    expect(flow(data.entries)).toEqual(flow(v1));
    expect(holdings(data.entries)).toEqual(holdings(v1));
  });

  it('maps plan templates and lastUsed, and starts with no tags or favorites', () => {
    expect(data.plans.map((p) => (p.template.kind === 'invest' ? p.template.symbol : p.template.categoryId))).toEqual([
      'expense.housing',
      'income.salary',
      '360750.KS',
      '069500.KS',
      'VOO',
    ]);
    expect(data.plans.every((p) => p.template.tagIds.length === 0)).toBe(true);
    expect(data.lastUsed).toEqual({
      kind: 'expense',
      income: { categoryId: 'income.salary', tagIds: [] },
      expense: { categoryId: 'expense.food', tagIds: [] },
      trade: { tagIds: [] },
    });
    expect(data.tags).toEqual([]);
    expect(data.favorites).toEqual([]);
    expect(data.categories.filter((c) => c.builtin)).toHaveLength(12);
  });

  it('is idempotent: migrating the result again changes nothing', () => {
    const once = migrateLedger(V1.state, 1, NAMES);
    const twice = migrateLedger(once, 1, NAMES);
    expect(twice).toEqual(once);
    expect(load(twice, 2).data).toEqual(data);
    // A current blob loads through the same path unchanged.
    expect(load(JSON.parse(JSON.stringify(data)), 2).data).toEqual(data);
  });
});

describe('migrateLedger with categories v1 did not know', () => {
  const blob = {
    entries: [
      { id: 'a', kind: 'expense', date: '2026-12-01', amountKRW: 4_500, category: '카페' },
      { id: 'b', kind: 'expense', date: '2026-12-02', amountKRW: 5_000, category: '  카페 ' },
      { id: 'c', kind: 'expense', date: '2026-12-03', amountKRW: 6_000, category: 'Coffee Bean' },
      { id: 'd', kind: 'expense', date: '2026-12-04', amountKRW: 7_000, category: 'coffee  bean' },
      { id: 'e', kind: 'expense', date: '2026-12-05', amountKRW: 8_000, category: '식비' },
      // Decomposed Hangul (NFD) is the same name as the composed form.
      { id: 'f', kind: 'expense', date: '2026-12-06', amountKRW: 9_000, category: '카페'.normalize('NFD') },
      { id: 'g', kind: 'income', date: '2026-12-07', amountKRW: 10_000, category: '용돈' },
      { id: 'h', kind: 'expense', date: '2026-12-08', amountKRW: 1_000, category: '   ' },
    ],
    plans: [{ id: 'p', dayOfMonth: 1, active: true, template: { kind: 'expense', amountKRW: 3_000, category: 'Coffee Bean' } }],
    lastUsed: { income: '용돈', expense: '카페' },
  };
  const { data, dropped } = load(blob, 1);
  const tax = taxonomy(data.categories, data.tags);
  const idOf = (id: string) => (data.entries.find((e) => e.id === id) as { categoryId: CategoryId }).categoryId;
  const nameOf = (id: string) => tax.categoryName(idOf(id));

  it('turns each distinct string into one category, trimmed, NFC and case/space-insensitively deduplicated', () => {
    expect(dropped).toBe(0);
    expect(data.entries).toHaveLength(8);
    const custom = data.categories.filter((c) => !c.builtin);
    expect(custom.map((c) => [c.kind, c.name])).toEqual([
      ['expense', '카페'],
      ['expense', 'Coffee Bean'],
      ['income', '용돈'],
    ]);
    expect(['a', 'b', 'f'].map(nameOf)).toEqual(['카페', '카페', '카페']);
    expect(['c', 'd'].map(nameOf)).toEqual(['Coffee Bean', 'Coffee Bean']);
  });

  it('matches a built-in by its name, and sends an empty string to 기타', () => {
    expect(nameOf('e')).toBe('식비');
    expect(idOf('e')).toBe('expense.food');
    expect(idOf('h')).toBe('expense.other');
  });

  it('points plans and lastUsed at the same records', () => {
    const t = data.plans[0].template;
    expect(t.kind !== 'invest' && tax.categoryName(t.categoryId)).toBe('Coffee Bean');
    expect(tax.categoryName(data.lastUsed.income.categoryId)).toBe('용돈');
    expect(tax.categoryName(data.lastUsed.expense.categoryId)).toBe('카페');
  });

  it('is idempotent here too', () => {
    const once = migrateLedger(blob, 1, NAMES);
    expect(migrateLedger(once, 1, NAMES)).toEqual(once);
  });
});
