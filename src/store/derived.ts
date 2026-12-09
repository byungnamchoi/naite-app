// Screen-facing views over the ledger. All math lives in src/domain.

import { useMemo } from 'react';

import { CAN } from '@/config/data-sources';
import { cashBalance, netWorth } from '@/domain/cashflow';
import { toISODate } from '@/domain/dates';
import { usdKrw } from '@/domain/fx';
import { holdings, valuation } from '@/domain/portfolio';
import { taxonomy } from '@/domain/taxonomy';
import type { LedgerData } from '@/domain/types';

import { useLedger } from './ledger';

/** The USD/KRW rate in use for this build (src/domain/fx.ts), from the ledger or a state read now. */
export const rateOf = (s: Pick<LedgerData, 'quotes' | 'entries' | 'fx' | 'settings'>) => usdKrw(s, CAN.fetchFx);

export function usePortfolio() {
  const entries = useLedger((s) => s.entries);
  const quotes = useLedger((s) => s.quotes);
  const fxSnapshot = useLedger((s) => s.fx);
  const settings = useLedger((s) => s.settings);
  return useMemo(() => {
    const fx = rateOf({ quotes, entries, fx: fxSnapshot, settings });
    const hs = holdings(entries);
    const v = valuation(hs, quotes, fx?.rate ?? null);
    const cash = cashBalance(settings.openingCashKRW, entries);
    return { fx, holdings: hs, valuation: v, cash, netWorth: netWorth(cash, v.valueKRW) };
  }, [entries, quotes, fxSnapshot, settings]);
}

/** Category and tag lookup (names, choosable categories, tags by id). The one place screens read labels from. */
export function useTaxonomy() {
  const categories = useLedger((s) => s.categories);
  const tags = useLedger((s) => s.tags);
  return useMemo(() => taxonomy(categories, tags), [categories, tags]);
}

export const today = () => toISODate(new Date());
