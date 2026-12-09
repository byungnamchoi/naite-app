import { describe, expect, it } from 'vitest';

import type { CategoryId, RecurringPlan, TagId } from '@/domain/types';

import type { PlanFormValues } from './plan-form-model';
import { parsePlanForm, valuesFromPlan } from './plan-form-model';

const instruments = { VOO: { symbol: 'VOO', name: 'VOO', currency: 'USD' as const, kind: 'etf' as const } };
const values = (patch: Partial<PlanFormValues>): PlanFormValues => ({
  kind: 'invest',
  day: 26,
  amount: '400,000',
  symbol: 'VOO',
  category: { income: 'income.salary' as CategoryId, expense: 'expense.housing' as CategoryId },
  tagIds: [],
  active: true,
  ...patch,
});

describe('parsePlanForm', () => {
  it('builds an invest plan from typed text', () => {
    expect(parsePlanForm(values({}), { id: 'p1', instruments })).toEqual({
      plan: { id: 'p1', dayOfMonth: 26, active: true, template: { kind: 'invest', symbol: 'VOO', amountKRW: 400000, tagIds: [] } },
    });
  });

  it('needs a known instrument for an invest plan, but not for income', () => {
    expect(parsePlanForm(values({ symbol: null }), { id: 'p1', instruments })).toHaveProperty('errors.symbol');
    expect(parsePlanForm(values({ kind: 'income', symbol: null }), { id: 'p1', instruments })).toHaveProperty(
      'plan.template.categoryId',
      'income.salary',
    );
  });

  it('rejects bad amounts and days', () => {
    expect(parsePlanForm(values({ amount: '0' }), { id: 'p1', instruments })).toHaveProperty('errors.amount');
    expect(parsePlanForm(values({ day: 32 }), { id: 'p1', instruments })).toHaveProperty('errors.day');
  });

  it('round-trips a plan through the form', () => {
    const plan: RecurringPlan = {
      id: 'p2',
      dayOfMonth: 5,
      active: false,
      template: { kind: 'expense', categoryId: 'expense.housing' as CategoryId, amountKRW: 650000, tagIds: ['t' as TagId] },
    };
    expect(parsePlanForm(valuesFromPlan(plan, values({})), { id: 'p2', instruments })).toEqual({ plan });
  });
});
