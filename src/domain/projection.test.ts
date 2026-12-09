import { describe, expect, it } from 'vitest';

import { project, projectScenarios } from './projection';
import type { MonthKey } from './types';

const from = (m: string) => m as MonthKey;

describe('project', () => {
  it('matches the closed-form future value with end-of-month contributions', () => {
    const S = 10_000_000;
    const C = 500_000;
    const rows = project({ startKRW: S, monthlyContributionKRW: C, annualReturnPct: 7, years: 10, from: from('2026-12') });
    const last = rows.at(-1)!;
    const r = Math.pow(1.07, 1 / 12) - 1;
    const n = 120;
    const closedForm = S * Math.pow(1 + r, n) + (C * (Math.pow(1 + r, n) - 1)) / r;
    expect(last.year).toBe(2036);
    expect(last.monthsElapsed).toBe(n);
    expect(last.totalKRW).toBeCloseTo(closedForm, 2);
    expect(last.principalKRW).toBe(S + C * n);
    expect(last.gainsKRW).toBeCloseTo(closedForm - (S + C * n), 2);
  });

  it('treats the rate as effective annual: one year with no contributions grows exactly that much', () => {
    const rows = project({ startKRW: 1_000_000, monthlyContributionKRW: 0, annualReturnPct: 10, years: 1, from: from('2026-12') });
    expect(rows[1].totalKRW).toBeCloseTo(1_100_000, 4);
  });

  it('gives one row per calendar year, starting with the rest of this year', () => {
    const rows = project({ startKRW: 0, monthlyContributionKRW: 100, annualReturnPct: 0, years: 3, from: from('2026-03') });
    expect(rows.map((r) => [r.year, r.monthsElapsed, r.totalKRW])).toEqual([
      [2026, 9, 900],
      [2027, 21, 2100],
      [2028, 33, 3300],
      [2029, 45, 4500],
    ]);
    expect(rows.every((r) => r.gainsKRW === 0)).toBe(true);
  });

  it('orders scenarios low < base < high', () => {
    const s = projectScenarios({
      startKRW: 5_000_000,
      monthlyContributionKRW: 300_000,
      annualReturnPct: 6,
      years: 20,
      from: from('2026-12'),
    });
    const end = (k: keyof typeof s) => s[k].at(-1)!.totalKRW;
    expect(end('low')).toBeLessThan(end('base'));
    expect(end('base')).toBeLessThan(end('high'));
    expect(s.low.at(-1)!.principalKRW).toBe(s.high.at(-1)!.principalKRW);
  });
});
