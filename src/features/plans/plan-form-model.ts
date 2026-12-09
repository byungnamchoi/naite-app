// The plan form's boundary: typed text in, a valid RecurringPlan out (or field errors).

import type { CategoryId, CategoryKind, Instrument, PlanKind, RecurringPlan, TagId } from '@/domain/types';
import { inBounds, LIMITS, parseNumberInput } from '@/domain/validate';
import { formatAmountInput } from '@/lib/format';
import { ko } from '@/strings/ko';

export type PlanFormValues = {
  kind: PlanKind;
  day: number;
  amount: string;
  symbol: string | null;
  /** The chosen category per kind, so switching kind and back keeps each. */
  category: Record<CategoryKind, CategoryId>;
  tagIds: TagId[];
  active: boolean;
};

export type PlanFormErrors = Partial<Record<'amount' | 'symbol' | 'day', string>>;

export function parsePlanForm(
  v: PlanFormValues,
  ctx: { id: string; instruments: Record<string, Instrument> },
): { plan: RecurringPlan } | { errors: PlanFormErrors } {
  const errors: PlanFormErrors = {};
  const amountKRW = parseNumberInput(v.amount, LIMITS.amountKRW);
  if (amountKRW === null) errors.amount = ko.entryForm.amountError;
  if (!inBounds(v.day, LIMITS.dayOfMonth)) errors.day = ko.planForm.dayError;
  const instrument = v.symbol ? ctx.instruments[v.symbol] : undefined;
  if (v.kind === 'invest' && !instrument) errors.symbol = ko.entryForm.noInstruments;
  if (amountKRW === null || Object.keys(errors).length > 0) return { errors };

  const base = { id: ctx.id, dayOfMonth: v.day, active: v.active };
  const tagIds = [...v.tagIds];
  switch (v.kind) {
    case 'invest':
      return instrument
        ? { plan: { ...base, template: { kind: 'invest', symbol: instrument.symbol, amountKRW, tagIds } } }
        : { errors: { symbol: ko.entryForm.noInstruments } };
    case 'income':
    case 'expense':
      return { plan: { ...base, template: { kind: v.kind, categoryId: v.category[v.kind], amountKRW, tagIds } } };
  }
}

export function valuesFromPlan(p: RecurringPlan, defaults: PlanFormValues): PlanFormValues {
  const t = p.template;
  return {
    ...defaults,
    kind: t.kind,
    day: p.dayOfMonth,
    active: p.active,
    amount: formatAmountInput(String(t.amountKRW)),
    symbol: t.kind === 'invest' ? t.symbol : defaults.symbol,
    category: t.kind === 'invest' ? defaults.category : { ...defaults.category, [t.kind]: t.categoryId },
    tagIds: [...t.tagIds],
  };
}
