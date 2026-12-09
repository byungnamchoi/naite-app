import { create } from 'zustand';

import type { Quote } from '@/domain/types';
import { quoteClient } from '@/services/prices/clients';
import type { PriceErrorKind } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';

import { useLedger } from './ledger';

export type RefreshStatus =
  { state: 'idle' } | { state: 'loading' } | { state: 'done'; at: string; ok: number; failed: number; reason: PriceErrorKind | null };

export const usePriceStatus = create<{ status: RefreshStatus }>(() => ({ status: { state: 'idle' } }));

/** Every added instrument's price, in a build that fetches quotes (a manual build has no client). Rates: src/store/fx.ts. */
function fetches(): Promise<Quote>[] {
  const client = quoteClient;
  return client ? Object.values(useLedger.getState().instruments).map((i) => client.quote(i.symbol).then((r) => r.quote)) : [];
}

/** Fetches what it can; failures keep the last known price. False when there was nothing to fetch. */
export async function refreshQuotes(): Promise<boolean> {
  if (usePriceStatus.getState().status.state === 'loading') return false;
  const jobs = fetches();
  if (jobs.length === 0) return false;
  usePriceStatus.setState({ status: { state: 'loading' } });
  const results = await Promise.allSettled(jobs);
  const quotes: Quote[] = [];
  let reason: PriceErrorKind | null = null;
  for (const r of results) {
    if (r.status === 'fulfilled') quotes.push(r.value);
    else reason = r.reason instanceof PriceError ? r.reason.kind : 'network';
  }
  if (quotes.length > 0) useLedger.getState().setQuotes(quotes);
  usePriceStatus.setState({
    status: { state: 'done', at: new Date().toISOString(), ok: quotes.length, failed: jobs.length - quotes.length, reason },
  });
  return true;
}

export type PrimeState = 'loading' | 'ok' | 'failed';

/** Per symbol: the first price fetch for an instrument just added or picked, so a form can say when to type it. */
export const usePrimeStatus = create<Record<string, PrimeState>>(() => ({}));

/**
 * Fetches a first price for an instrument. A failure only leaves the price to be typed; it never
 * blocks adding. In a build that does not fetch quotes it does nothing, so no form says a fetch failed.
 */
export async function primeQuote(symbol: string): Promise<boolean> {
  if (!quoteClient) return false;
  usePrimeStatus.setState({ [symbol]: 'loading' });
  try {
    useLedger.getState().setQuotes([(await quoteClient.quote(symbol)).quote]);
    usePrimeStatus.setState({ [symbol]: 'ok' });
    return true;
  } catch {
    usePrimeStatus.setState({ [symbol]: 'failed' });
    return false;
  }
}
