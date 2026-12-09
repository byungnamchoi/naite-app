import { daysInMonth, isoDate, monthOf, monthParts } from './dates';
import type { Currency, Entry, ISODate, MonthKey, RecurringPlan } from './types';

export type DuePlan = {
  plan: RecurringPlan;
  month: MonthKey;
  scheduledDate: ISODate;
  /** The scheduled day has arrived. */
  isDue: boolean;
};

export function scheduledDate(month: MonthKey, dayOfMonth: number): ISODate {
  const { year, month: m } = monthParts(month);
  return isoDate(year, m, Math.min(dayOfMonth, daysInMonth(year, m)));
}

export const isRecorded = (entries: readonly Entry[], planId: string, month: MonthKey) =>
  entries.some((e) => e.plan?.planId === planId && e.plan.month === month);

/** Active plans with no entry recorded for `today`'s month, by scheduled day. */
export function duePlans(plans: readonly RecurringPlan[], entries: readonly Entry[], today: ISODate): DuePlan[] {
  const month = monthOf(today);
  return plans
    .filter((p) => p.active && !isRecorded(entries, p.id, month))
    .map((plan) => {
      const date = scheduledDate(month, plan.dayOfMonth);
      return { plan, month, scheduledDate: date, isDue: date <= today };
    })
    .sort((a, b) => a.plan.dayOfMonth - b.plan.dayOfMonth);
}

/** Deterministic id, so the same plan-month can never be two entries. */
export const planEntryId = (planId: string, month: MonthKey) => `plan:${planId}:${month}`;

/** Recorded on the scheduled day, or today when confirmed early. */
const recordDate = (month: MonthKey, dayOfMonth: number, today: ISODate): ISODate => {
  const scheduled = scheduledDate(month, dayOfMonth);
  return scheduled < today ? scheduled : today;
};

/** Whole shares for KRW listings; 4 decimals (fractional) for USD listings. */
export function investQuantity(amountKRW: number, priceNative: number, fxRate: number, currency: Currency): number {
  if (priceNative <= 0 || fxRate <= 0) return 0;
  const raw = amountKRW / (priceNative * fxRate);
  return currency === 'KRW' ? Math.floor(raw) : Math.floor(raw * 1e4) / 1e4;
}

export type InvestPricing = { price: number; currency: Currency; fxRate: number };

/**
 * The entry a plan would record for `month`. Invest plans need pricing
 * (current quote and FX); quantity comes from the plan's KRW amount.
 */
export function draftFromPlan(plan: RecurringPlan, month: MonthKey, today: ISODate, pricing: InvestPricing | null): Entry | null {
  const t = plan.template;
  const base = {
    id: planEntryId(plan.id, month),
    date: recordDate(month, plan.dayOfMonth, today),
    plan: { planId: plan.id, month },
    tagIds: [...t.tagIds],
  };
  switch (t.kind) {
    case 'income':
    case 'expense':
      return { ...base, kind: t.kind, amountKRW: t.amountKRW, categoryId: t.categoryId };
    case 'invest':
      if (!pricing) return null;
      return {
        ...base,
        kind: 'trade',
        symbol: t.symbol,
        side: 'buy',
        quantity: investQuantity(t.amountKRW, pricing.price, pricing.fxRate, pricing.currency),
        price: pricing.price,
        currency: pricing.currency,
        fxRate: pricing.fxRate,
      };
  }
}

/**
 * Adds an entry unless the ledger already holds it: same id, or the same
 * plan-month. Running it twice converges to one entry.
 */
export function appendEntry(entries: readonly Entry[], entry: Entry): readonly Entry[] {
  const exists = entries.some(
    (e) => e.id === entry.id || (entry.plan && e.plan?.planId === entry.plan.planId && e.plan.month === entry.plan.month),
  );
  return exists ? entries : [...entries, entry];
}

/** Sum of active invest plans' monthly amounts. */
export const monthlyInvestFromPlans = (plans: readonly RecurringPlan[]) =>
  plans.reduce((acc, p) => acc + (p.active && p.template.kind === 'invest' ? p.template.amountKRW : 0), 0);
