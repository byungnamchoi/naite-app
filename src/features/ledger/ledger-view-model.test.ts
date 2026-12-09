import { describe, expect, it } from 'vitest';

import type { MonthKey } from '@/domain/types';
import { ko } from '@/strings/ko';

import type { MonthsView } from './ledger-view-model';
import { dayTotalSummary, isMonthOpen, toggledPref, totalsSummary } from './ledger-view-model';

const m = (s: string) => s as MonthKey;
const view = (patch: Partial<MonthsView>): MonthsView => ({
  pref: null,
  overrides: new Map(),
  filtering: false,
  current: m('2026-12'),
  ...patch,
});

describe('isMonthOpen', () => {
  it('opens only the current month by default', () => {
    expect(isMonthOpen(m('2026-12'), view({}))).toBe(true);
    expect(isMonthOpen(m('2026-11'), view({}))).toBe(false);
  });

  it('follows the saved 간략히/자세히 choice', () => {
    expect(isMonthOpen(m('2026-12'), view({ pref: 'brief' }))).toBe(false);
    expect(isMonthOpen(m('2025-01'), view({ pref: 'detailed' }))).toBe(true);
  });

  it('opens every month while searching', () => {
    expect(isMonthOpen(m('2026-03'), view({ pref: 'brief', filtering: true }))).toBe(true);
  });

  it('lets a hand toggle win over everything for that month only', () => {
    const overrides = new Map([
      [m('2026-11'), true],
      [m('2026-12'), false],
    ]);
    const v = view({ overrides, filtering: true });
    expect(isMonthOpen(m('2026-11'), { ...v, filtering: false })).toBe(true);
    expect(isMonthOpen(m('2026-12'), v)).toBe(false);
    expect(isMonthOpen(m('2026-10'), v)).toBe(true);
  });

  it('간략히 folds everything first, then opens everything', () => {
    expect(toggledPref(null)).toBe('brief');
    expect(toggledPref('brief')).toBe('detailed');
    expect(toggledPref('detailed')).toBe('brief');
  });
});

describe('summaries', () => {
  const t = { count: 12, income: 3_800_000, expense: 412_000, invested: 400_000, leftover: 2_988_000 };

  it('spells out every part of a month, folded or not', () => {
    expect(totalsSummary(t, { hidden: false })).toBe(
      '수입 3,800,000원 · 지출 412,000원 · 투자 400,000원 · 남은 돈 2,988,000원 · 기록 12건',
    );
  });

  it('keeps the count but no amounts when amounts are hidden', () => {
    expect(totalsSummary(t, { hidden: true })).toBe(`기록 12건 · ${ko.common.hiddenAmount}`);
    expect(dayTotalSummary(t, { hidden: true })).toBe(ko.common.hiddenAmount);
  });

  it('a day shows only what happened that day', () => {
    expect(dayTotalSummary({ count: 1, income: 0, expense: 12_000, invested: 0, leftover: -12_000 }, { hidden: false })).toBe(
      '지출 12,000원',
    );
  });
});
