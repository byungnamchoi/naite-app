// What the 기록 list shows, decided without React: which months are open, and the
// one-line summaries that stay visible when a month is folded.

import type { Totals } from '@/domain/filter';
import type { LedgerMonths, MonthKey } from '@/domain/types';
import { formatWon } from '@/lib/format';
import { ko } from '@/strings/ko';

export type MonthsView = {
  /** The saved 간략히/자세히 choice; null until the user picks one. */
  pref: LedgerMonths;
  /** Months the user opened or closed by hand this session. */
  overrides: ReadonlyMap<MonthKey, boolean>;
  /** A search or filter is on: every month shown has matches, so all open. */
  filtering: boolean;
  current: MonthKey;
};

/** A hand toggle wins; then a search opens everything; then the saved choice; by default only this month. */
export function isMonthOpen(month: MonthKey, v: MonthsView): boolean {
  const override = v.overrides.get(month);
  if (override !== undefined) return override;
  if (v.filtering) return true;
  if (v.pref === 'brief') return false;
  if (v.pref === 'detailed') return true;
  return month === v.current;
}

/** The 간략히 toggle: pressed means every month folded. Pressing it again opens them all. */
export const isBrief = (pref: LedgerMonths) => pref === 'brief';
export const toggledPref = (pref: LedgerMonths): Exclude<LedgerMonths, null> => (pref === 'brief' ? 'detailed' : 'brief');

const won = (n: number) => formatWon(n);

/** "수입 3,800,000원 · 지출 412,000원 · 투자 400,000원 · 남은 돈 2,988,000원 · 기록 12건". */
export function totalsSummary(t: Totals, { hidden }: { hidden: boolean }): string {
  const count = ko.calendar.count(t.count);
  if (hidden) return `${count} · ${ko.common.hiddenAmount}`;
  const p = ko.ledger.parts;
  return [
    `${p.income} ${won(t.income)}`,
    `${p.expense} ${won(t.expense)}`,
    `${p.invested} ${won(t.invested)}`,
    `${p.leftover} ${won(t.leftover)}`,
    count,
  ].join(' · ');
}

/** A day's header total: only what happened that day ("지출 12,000원 · 수입 3,800,000원"). */
export function dayTotalSummary(t: Totals, { hidden }: { hidden: boolean }): string {
  if (hidden) return ko.common.hiddenAmount;
  const p = ko.ledger.parts;
  return [
    t.expense ? `${p.expense} ${won(t.expense)}` : null,
    t.income ? `${p.income} ${won(t.income)}` : null,
    t.invested ? `${p.invested} ${won(t.invested)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
