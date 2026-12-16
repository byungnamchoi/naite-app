import { describe, expect, it } from 'vitest';

import { NAMES } from '../fixtures/names';
import type { CategoryId, Entry, ISODate, MonthKey, Quote, TagId } from '../types';
import { mergeShared, sameShared } from './merge';
import type { SharedLedger } from './shared';
import { emptyShared } from './shared';

const day = (d: string) => d as ISODate;
const expense = (id: string, amountKRW: number, extra: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'expense', date: day('2026-12-01'), amountKRW, categoryId: 'expense.food' as CategoryId, tagIds: [], ...extra }) as Entry;

const base: SharedLedger = { ...emptyShared(NAMES), entries: [expense('a', 1000), expense('b', 2000), expense('c', 3000)] };
const ids = (s: SharedLedger) => s.entries.map((e) => e.id).sort();
const amountOf = (s: SharedLedger, id: string) => (s.entries.find((e) => e.id === id) as { amountKRW?: number } | undefined)?.amountKRW;

describe('mergeShared', () => {
  it('keeps what each side added and changed on different records', () => {
    const local = { ...base, entries: [...base.entries.map((e) => (e.id === 'a' ? expense('a', 1500) : e)), expense('l1', 10)] };
    const remote = { ...base, entries: [...base.entries.map((e) => (e.id === 'b' ? expense('b', 2500) : e)), expense('r1', 20)] };
    const { merged, conflicts } = mergeShared(base, local, remote);
    expect(ids(merged)).toEqual(['a', 'b', 'c', 'l1', 'r1']);
    expect(amountOf(merged, 'a')).toBe(1500);
    expect(amountOf(merged, 'b')).toBe(2500);
    expect(conflicts).toBe(0);
  });

  it('does not bring back a record one side deleted and the other left alone', () => {
    const local = { ...base, entries: base.entries.filter((e) => e.id !== 'c') };
    expect(ids(mergeShared(base, local, base).merged)).toEqual(['a', 'b']);
    expect(ids(mergeShared(base, base, local).merged)).toEqual(['a', 'b']);
  });

  it('keeps an edit over a deletion of the same record, and counts it', () => {
    const deleted = { ...base, entries: base.entries.filter((e) => e.id !== 'c') };
    const edited = { ...base, entries: base.entries.map((e) => (e.id === 'c' ? expense('c', 3333) : e)) };
    for (const [local, remote] of [
      [deleted, edited],
      [edited, deleted],
    ]) {
      const { merged, conflicts } = mergeShared(base, local, remote);
      expect(amountOf(merged, 'c')).toBe(3333);
      expect(conflicts).toBe(1);
    }
  });

  it("keeps this device's version when both changed a record differently, and counts it", () => {
    const local = { ...base, entries: base.entries.map((e) => (e.id === 'a' ? expense('a', 1100) : e)) };
    const remote = { ...base, entries: base.entries.map((e) => (e.id === 'a' ? expense('a', 1200) : e)) };
    const { merged, conflicts } = mergeShared(base, local, remote);
    expect(amountOf(merged, 'a')).toBe(1100);
    expect(conflicts).toBe(1);
  });

  it('agrees without a conflict when both made the same change', () => {
    const both = { ...base, entries: base.entries.map((e) => (e.id === 'a' ? expense('a', 1100, { memo: '점심' }) : e)) };
    expect(mergeShared(base, both, { ...both, entries: [...both.entries] }).conflicts).toBe(0);
  });

  it('keeps the newer price when both sides changed one', () => {
    const q = (price: number, asOf: string): Quote => ({ symbol: 'VOO', price, currency: 'USD', asOf, source: 'manual' });
    const b = { ...base, quotes: { VOO: q(500, '2026-12-01T00:00:00.000Z') } };
    const local = { ...b, quotes: { VOO: q(510, '2026-12-03T00:00:00.000Z') } };
    const remote = { ...b, quotes: { VOO: q(505, '2026-12-02T00:00:00.000Z') } };
    expect(mergeShared(b, local, remote)).toMatchObject({ merged: { quotes: { VOO: { price: 510 } } }, conflicts: 0 });
    expect(mergeShared(b, remote, local)).toMatchObject({ merged: { quotes: { VOO: { price: 510 } } }, conflicts: 0 });
  });

  it('merges the shared settings field by field', () => {
    const local = { ...base, settings: { ...base.settings, openingCashKRW: 5_000_000 } };
    const remote = { ...base, settings: { ...base.settings, projection: { ...base.settings.projection, years: 30 } } };
    const { merged, conflicts } = mergeShared(base, local, remote);
    expect(merged.settings.openingCashKRW).toBe(5_000_000);
    expect(merged.settings.projection.years).toBe(30);
    expect(conflicts).toBe(0);
  });

  it('keeps one record per plan and month when both devices recorded it', () => {
    const plan = { planId: 'p1', month: '2026-12' as MonthKey };
    const local = { ...base, entries: [...base.entries, expense('mine', 50_000, { plan })] };
    const remote = { ...base, entries: [...base.entries, expense('theirs', 50_000, { plan })] };
    const { merged, conflicts } = mergeShared(base, local, remote);
    expect(merged.entries.filter((e) => e.plan).map((e) => e.id)).toEqual(['mine']);
    expect(conflicts).toBe(1);
  });

  it('keeps a category or tag that a kept record still uses', () => {
    const pets = { id: 'cat-pets' as CategoryId, kind: 'expense' as const, name: '반려동물', order: 9, builtin: false, hidden: false };
    const trip = { id: 'tag-trip' as TagId, name: '여행', color: 'teal' as const };
    const b = { ...base, categories: [...base.categories, pets], tags: [trip] };
    // This device deleted both; the other one recorded something with them meanwhile.
    const local = { ...b, categories: base.categories, tags: [] };
    const remote = { ...b, entries: [...b.entries, expense('new', 9000, { categoryId: pets.id, tagIds: [trip.id] })] };
    const { merged } = mergeShared(b, local, remote);
    expect(merged.entries.map((e) => e.id)).toContain('new');
    expect(merged.categories.map((c) => c.id)).toContain('cat-pets');
    expect(merged.tags.map((t) => t.id)).toEqual(['tag-trip']);
  });

  it('on a first sync, a device with nothing recorded takes the server copy as it is', () => {
    const empty = emptyShared(NAMES);
    const remote = { ...base, settings: { ...base.settings, openingCashKRW: 1_000_000 } };
    const { merged, conflicts } = mergeShared(empty, empty, remote);
    expect(sameShared(merged, remote)).toBe(true);
    expect(conflicts).toBe(0);
  });

  it('on a first sync, keeps the records of both devices', () => {
    const empty = emptyShared(NAMES);
    const local = { ...empty, entries: [expense('x', 1)] };
    const remote = { ...empty, entries: [expense('y', 2)] };
    expect(ids(mergeShared(empty, local, remote).merged)).toEqual(['x', 'y']);
  });

  it("returns the server's copy exactly when this device changed nothing", () => {
    const remote = { ...base, entries: [expense('r1', 20), ...base.entries.slice().reverse()] };
    expect(sameShared(mergeShared(base, base, remote).merged, remote)).toBe(true);
  });
});
