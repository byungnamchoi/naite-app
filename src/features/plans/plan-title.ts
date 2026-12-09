import type { Taxonomy } from '@/domain/taxonomy';
import type { Instrument, RecurringPlan } from '@/domain/types';

/** "TIGER 미국S&P500", "월급", "주거·통신": what a plan is about, for lists and labels. */
export function planTitle(plan: RecurringPlan, instruments: Record<string, Instrument>, tax: Taxonomy): string {
  const t = plan.template;
  return t.kind === 'invest' ? (instruments[t.symbol]?.name ?? t.symbol) : tax.categoryName(t.categoryId);
}
