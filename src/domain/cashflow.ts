import { monthOf } from './dates';
import { tradeAmountKRW } from './portfolio';
import type { CategoryId, Entry, MonthKey } from './types';

export type MonthFlow = {
  month: MonthKey;
  /** Income per category id; categories with none are absent. */
  income: Partial<Record<CategoryId, number>>;
  incomeTotal: number;
  expense: number;
  buys: number;
  sells: number;
  /** Net buys: buys − sells. */
  invested: number;
  /** income − expense − invested: the month's net cash change. */
  leftover: number;
};

export function emptyMonthFlow(month: MonthKey): MonthFlow {
  return { month, income: {}, incomeTotal: 0, expense: 0, buys: 0, sells: 0, invested: 0, leftover: 0 };
}

/** Cash flow per month, keyed by month. Months without entries are absent. */
export function monthlyCashflow(entries: readonly Entry[]): Map<MonthKey, MonthFlow> {
  const flows = new Map<MonthKey, MonthFlow>();
  for (const e of entries) {
    const month = monthOf(e.date);
    const f = flows.get(month) ?? emptyMonthFlow(month);
    switch (e.kind) {
      case 'income':
        f.income[e.categoryId] = (f.income[e.categoryId] ?? 0) + e.amountKRW;
        f.incomeTotal += e.amountKRW;
        break;
      case 'expense':
        f.expense += e.amountKRW;
        break;
      case 'trade':
        if (e.side === 'buy') f.buys += tradeAmountKRW(e);
        else f.sells += tradeAmountKRW(e);
        break;
      default:
        return assertNever(e);
    }
    f.invested = f.buys - f.sells;
    f.leftover = f.incomeTotal - f.expense - f.invested;
    flows.set(month, f);
  }
  return flows;
}

/** Total amount per category id, over income and expense entries. */
export function categoryTotals(entries: readonly Entry[]): Map<CategoryId, number> {
  const totals = new Map<CategoryId, number>();
  for (const e of entries) if (e.kind !== 'trade') totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amountKRW);
  return totals;
}

/** openingCash + income − expense − buys + sells. */
export function cashBalance(openingCashKRW: number, entries: readonly Entry[]): number {
  let cash = openingCashKRW;
  for (const f of monthlyCashflow(entries).values()) cash += f.leftover;
  return cash;
}

export const netWorth = (cashKRW: number, holdingsValueKRW: number) => cashKRW + holdingsValueKRW;

/** Exhaustiveness guard. The message never includes the value: no ledger data in crash output. */
export function assertNever(_x: never): never {
  throw new Error('Unhandled variant');
}
