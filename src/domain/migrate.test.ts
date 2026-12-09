import { describe, expect, it } from 'vitest';

import { categoryTotals, monthlyCashflow } from './cashflow';
import V1_BLOB from './fixtures/ledger-v1-sample.json';
import V2_BLOB from './fixtures/ledger-v2-sample.json';
import { usdKrw } from './fx';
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

/** When the tests' migrations run. */
const NOW = new Date('2026-12-09T07:00:00.000Z');

/** The load path the store runs: migrate, then validate. */
const load = (state: unknown, version: number, now = NOW) => parseLedgerData(migrateLedger(state, version, NAMES, now), NAMES);

describe('migrateLedger v1 → v2 on the persisted sample blob', () => {
  const { data, dropped } = load(V1.state, V1.version);

  it('keeps every entry, plan, instrument and quote', () => {
    expect(V1.version).toBe(1);
    expect(LEDGER_VERSION).toBe(3);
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
    const once = migrateLedger(V1.state, 1, NAMES, NOW);
    const twice = migrateLedger(once, 1, NAMES, NOW);
    expect(twice).toEqual(once);
    expect(load(twice, 1).data).toEqual(data);
    // A current blob loads through the same path unchanged.
    expect(load(JSON.parse(JSON.stringify(data)), LEDGER_VERSION).data).toEqual(data);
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
    const once = migrateLedger(blob, 1, NAMES, NOW);
    expect(migrateLedger(once, 1, NAMES, NOW)).toEqual(once);
  });
});

/**
 * A real v2 blob: `{ state, version: 2 }` as zustand persisted it, from the v2 sample generator
 * before the v3 schema existed (123 entries, a USD/KRW rate typed at 2026-12-09T06:30Z), with
 * 금액 숨기기, 앱 잠금 and 간략히 turned on.
 */
const V2 = structuredClone(V2_BLOB) as unknown as {
  state: Record<string, unknown> & { settings: Record<string, unknown> };
  version: number;
};

describe('migrateLedger v2 → v3 on the persisted sample blob', () => {
  const { data, dropped } = load(V2.state, V2.version);

  it('loads every record and choice exactly as stored', () => {
    expect(V2.version).toBe(2);
    expect(dropped).toBe(0);
    const { fx, settings, ...rest } = data;
    const { settings: before, ...stored } = V2.state;
    expect(rest).toEqual(stored);
    expect(settings).toEqual({ ...before, autoFx: true, autoFxSince: NOW.toISOString() });
    expect(settings).toMatchObject({ hideAmounts: true, appLock: true, ledgerMonths: 'brief' });
    expect(fx).toBeNull();
  });

  it('values dollar holdings as before until reference rates arrive, then with them', () => {
    const before = usdKrw(data, true);
    expect(before).toMatchObject({ source: 'manual', rate: 1319.58 });
    // The upgrade chose automatic rates after that rate was typed, so the first reference rate replaces it.
    const fx = { date: '2026-12-09', fetchedAt: '2026-12-09T08:00:00.000Z', krw: { USD: 1317.59, JPY: 820.14, EUR: 1429.84 } };
    expect(usdKrw({ ...data, fx: fx as typeof data.fx }, true)).toMatchObject({ source: 'reference', rate: 1317.59 });
  });

  it('is idempotent: migrating again, later, changes nothing', () => {
    const once = migrateLedger(V2.state, 2, NAMES, NOW);
    expect(migrateLedger(once, 2, NAMES, new Date('2026-12-10T00:00:00.000Z'))).toEqual(once);
    expect(load(once, 2, new Date('2026-12-10T00:00:00.000Z')).data).toEqual(data);
  });

  it('keeps a choice already made, and treats a null time as no choice', () => {
    const made = { ...V2.state, settings: { ...V2.state.settings, autoFx: false, autoFxSince: '2026-12-01T00:00:00.000Z' } };
    expect(load(made, 2).data.settings).toMatchObject({ autoFx: false, autoFxSince: '2026-12-01T00:00:00.000Z' });
    // Only a newer build's defaults could have written null into a v2 blob.
    const defaults = { ...V2.state, settings: { ...V2.state.settings, autoFx: true, autoFxSince: null } };
    expect(load(defaults, 2).data.settings.autoFxSince).toBe(NOW.toISOString());
  });

  it('takes a v1 blob all the way', () => {
    const { data: fromV1 } = load(V1.state, 1);
    expect(fromV1.settings).toMatchObject({ autoFx: true, autoFxSince: NOW.toISOString() });
    expect(fromV1.fx).toBeNull();
  });
});
