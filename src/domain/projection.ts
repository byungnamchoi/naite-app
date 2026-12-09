import { monthParts } from './dates';
import type { MonthKey } from './types';

export type ProjectionInput = {
  startKRW: number;
  monthlyContributionKRW: number;
  /** Effective annual return: 6 means a year with no contributions grows 6%. */
  annualReturnPct: number;
  years: number;
  /** The current month. The start value is taken as of its end. */
  from: MonthKey;
};

export type ProjectionRow = {
  year: number;
  monthsElapsed: number;
  principalKRW: number;
  gainsKRW: number;
  totalKRW: number;
};

export const monthlyRate = (annualReturnPct: number) => Math.pow(1 + annualReturnPct / 100, 1 / 12) - 1;

/**
 * Year-end values for the current year through `years` years later.
 * Monthly compounding at the effective monthly rate, contribution at each month's end.
 */
export function project(input: ProjectionInput): ProjectionRow[] {
  const { year: startYear, month: startMonth } = monthParts(input.from);
  const r = monthlyRate(input.annualReturnPct);
  const rows: ProjectionRow[] = [];
  let total = input.startKRW;
  let months = 0;
  for (let year = startYear; year <= startYear + input.years; year++) {
    const target = (year - startYear) * 12 + (12 - startMonth);
    for (; months < target; months++) total = total * (1 + r) + input.monthlyContributionKRW;
    const principalKRW = input.startKRW + input.monthlyContributionKRW * months;
    rows.push({ year, monthsElapsed: months, principalKRW, gainsKRW: total - principalKRW, totalKRW: total });
  }
  return rows;
}

export type Scenario = 'low' | 'base' | 'high';
export const SCENARIO_SPREAD_PCT = 3;

export const SCENARIO_DELTA_PCT: Record<Scenario, number> = {
  low: -SCENARIO_SPREAD_PCT,
  base: 0,
  high: SCENARIO_SPREAD_PCT,
};

export function projectScenarios(input: ProjectionInput): Record<Scenario, ProjectionRow[]> {
  const run = (s: Scenario) => project({ ...input, annualReturnPct: input.annualReturnPct + SCENARIO_DELTA_PCT[s] });
  return { low: run('low'), base: run('base'), high: run('high') };
}
