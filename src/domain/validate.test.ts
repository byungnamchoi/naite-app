import { describe, expect, it } from 'vitest';

import { NAMES } from './fixtures/names';
import { duePlans } from './plans';
import { sampleData } from './sample';
import { emptyLedgerData } from './taxonomy';
import type { ISODate } from './types';
import { LIMITS, parseLedgerData, parseNumberInput } from './validate';

describe('parseNumberInput', () => {
  it('accepts formatted amounts and rejects junk, negatives, zero and absurd values', () => {
    expect(parseNumberInput('1,234,000', LIMITS.amountKRW)).toBe(1_234_000);
    expect(parseNumberInput(' 50,000원 ', LIMITS.amountKRW)).toBe(50_000);
    expect(parseNumberInput('abc', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('-5000', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('0', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('1e20', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('9999999999999', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('12.5', LIMITS.amountKRW)).toBeNull();
    expect(parseNumberInput('0.4572', LIMITS.quantity)).toBe(0.4572);
  });
});

describe('parseLedgerData', () => {
  it('round-trips the sample ledger through JSON unchanged', () => {
    const data = sampleData('2026-12-08' as ISODate, NAMES);
    const { data: parsed, dropped } = parseLedgerData(JSON.parse(JSON.stringify(data)), NAMES);
    expect(dropped).toBe(0);
    expect(parsed).toEqual(JSON.parse(JSON.stringify(data)));
  });

  it('falls back to an empty ledger for a blob of the wrong shape', () => {
    for (const junk of ['oops', 42, [], null, undefined]) {
      expect(parseLedgerData(junk, NAMES).data).toEqual(emptyLedgerData(NAMES));
    }
  });

  it('drops invalid rows one by one and keeps the rest', () => {
    const good = { id: 'g', kind: 'expense', date: '2026-12-01', amountKRW: 5000, categoryId: 'expense.food', tagIds: [] };
    const blob = {
      entries: [
        good,
        { ...good, id: 'nan', amountKRW: Number.NaN },
        { ...good, id: 'neg', amountKRW: -1 },
        { ...good, id: 'cat', categoryId: 42 },
        { ...good, id: 'date', date: '2026-02-30' },
        { id: 'fx', kind: 'trade', date: '2026-12-01', symbol: 'A', side: 'buy', quantity: 1, price: 1, currency: 'KRW', fxRate: 1300 },
        'not an entry',
      ],
      settings: { openingCashKRW: -100, projection: { annualReturnPct: 500, years: 10 } },
    };
    const { data, dropped } = parseLedgerData(blob, NAMES);
    expect(data.entries.map((e) => e.id)).toEqual(['g']);
    expect(dropped).toBe(6);
    expect(data.settings.openingCashKRW).toBe(0);
    expect(data.settings.projection.annualReturnPct).toBe(6);
    expect(data.settings.projection.years).toBe(10);
  });

  it('repairs references: a missing category lands in 기타, unknown tags fall off, built-ins come back', () => {
    const blob = {
      categories: [{ id: 'mine', kind: 'expense', name: ' 카페 ', order: 0, builtin: false, hidden: false }],
      tags: [
        { id: 't1', name: '회사', color: 'blue' },
        { id: 't1', name: '중복', color: 'red' },
        { id: 't2', name: '색 없음', color: 'plaid' },
      ],
      entries: [
        { id: 'a', kind: 'expense', date: '2026-12-01', amountKRW: 5000, categoryId: 'mine', tagIds: ['t1', 't1', 'gone'] },
        { id: 'b', kind: 'expense', date: '2026-12-01', amountKRW: 5000, categoryId: 'deleted', tagIds: [] },
        { id: 'c', kind: 'income', date: '2026-12-01', amountKRW: 5000, categoryId: 'mine', tagIds: [] },
      ],
      favorites: [{ id: 'f', name: '커피', template: { kind: 'expense', categoryId: 'mine', tagIds: ['t1'], memo: '라떼' } }],
      lastUsed: { kind: 'income', income: { categoryId: 'mine', tagIds: [] }, expense: { categoryId: 'mine', tagIds: ['t1'] } },
    };
    const { data, dropped } = parseLedgerData(blob, NAMES);
    // The tag with an unknown color; a repeated id keeps its first row.
    expect(dropped).toBe(1);
    expect(data.tags).toEqual([{ id: 't1', name: '회사', color: 'blue' }]);
    expect(data.entries.map((e) => [e.id, e.kind !== 'trade' && e.categoryId, e.tagIds])).toEqual([
      ['a', 'mine', ['t1']],
      ['b', 'expense.other', []],
      ['c', 'income.other', []],
    ]);
    expect(data.categories.find((c) => c.id === 'mine')?.name).toBe('카페');
    expect(data.categories.filter((c) => c.builtin)).toHaveLength(12);
    expect(data.favorites[0].template).toEqual({ kind: 'expense', categoryId: 'mine', tagIds: ['t1'], memo: '라떼' });
    expect(data.lastUsed).toEqual({
      kind: 'income',
      income: { categoryId: 'income.salary', tagIds: [] },
      expense: { categoryId: 'mine', tagIds: ['t1'] },
      trade: { tagIds: [] },
    });
  });

  it('strips control characters from text and caps its length', () => {
    const blob = { instruments: { X: { symbol: 'x', name: 'Evil\u0000\u001bName' + 'z'.repeat(200), currency: 'USD', kind: 'stock' } } };
    const inst = parseLedgerData(blob, NAMES).data.instruments.X;
    expect(inst.symbol).toBe('X');
    expect(inst.name.startsWith('EvilName')).toBe(true);
    expect(inst.name.length).toBe(60);
  });
});

describe('sampleData', () => {
  it('leaves this month’s salary and invest plans to confirm', () => {
    const today = '2026-12-08' as ISODate;
    const data = sampleData(today, NAMES);
    expect(duePlans(data.plans, data.entries, today).map((d) => d.plan.id)).toEqual([
      'sample-salary',
      'sample-sp500',
      'sample-kodex',
      'sample-voo',
    ]);
    expect(data.entries.every((e) => e.date <= today)).toBe(true);
  });
});
