// Screen-facing views over the ledger. All math lives in src/domain.

import { useMemo } from 'react';

import { cashBalance, netWorth } from '@/domain/cashflow';
import { toISODate } from '@/domain/dates';
import { holdings, usdKrw, valuation } from '@/domain/portfolio';
import { taxonomy } from '@/domain/taxonomy';

import { useLedger } from './ledger';

export function usePortfolio() {
  const entries = useLedger((s) => s.entries);
  const quotes = useLedger((s) => s.quotes);
  const openingCashKRW = useLedger((s) => s.settings.openingCashKRW);
  return useMemo(() => {
    const fx = usdKrw(quotes, entries);
    const hs = holdings(entries);
    const v = valuation(hs, quotes, fx?.rate ?? null);
    const cash = cashBalance(openingCashKRW, entries);
    return { fx, holdings: hs, valuation: v, cash, netWorth: netWorth(cash, v.valueKRW) };
  }, [entries, quotes, openingCashKRW]);
}

/** Category and tag lookup (names, choosable categories, tags by id). The one place screens read labels from. */
export function useTaxonomy() {
  const categories = useLedger((s) => s.categories);
  const tags = useLedger((s) => s.tags);
  return useMemo(() => taxonomy(categories, tags), [categories, tags]);
}

export const today = () => toISODate(new Date());
