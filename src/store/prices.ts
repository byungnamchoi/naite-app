import { create } from 'zustand';

import type { Quote } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import { fxClient, quoteClient } from '@/services/prices/clients';
import type { PriceErrorKind } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';

import { useLedger } from './ledger';

export type RefreshStatus =
  { state: 'idle' } | { state: 'loading' } | { state: 'done'; at: string; ok: number; failed: number; reason: PriceErrorKind | null };

export const usePriceStatus = create<{ status: RefreshStatus }>(() => ({ status: { state: 'idle' } }));

/**
 * What this build can fetch now: every added instrument when it fetches quotes, and USD/KRW
 * when it fetches the rate and any instrument is in dollars. Manual slots have no client.
 */
function fetches(): Promise<Quote>[] {
  const list = Object.values(useLedger.getState().instruments);
  const jobs: Promise<Quote>[] = [];
  if (quoteClient) for (const i of list) jobs.push(quoteClient.quote(i.symbol).then((r) => r.quote));
  if (fxClient && list.some((i) => i.currency === 'USD')) jobs.push(fxClient.usdKrw());
  return jobs;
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
 * Fetches a first price for an instrument, and the USD/KRW rate when it is in dollars and no
 * rate is known yet. A failure only leaves the price to be typed; it never blocks adding.
 * In a build that does not fetch quotes it does nothing, so no form says a fetch failed.
 */
export async function primeQuote(symbol: string): Promise<boolean> {
  if (!quoteClient) return false;
  const { instruments, quotes } = useLedger.getState();
  const needFx = fxClient !== null && instruments[symbol]?.currency === 'USD' && !quotes[USDKRW_SYMBOL];
  usePrimeStatus.setState({ [symbol]: 'loading' });
  const [main, fx] = await Promise.allSettled([quoteClient.quote(symbol), needFx && fxClient ? fxClient.usdKrw() : null]);
  const got: Quote[] = [];
  if (main.status === 'fulfilled') got.push(main.value.quote);
  if (fx.status === 'fulfilled' && fx.value) got.push(fx.value);
  if (got.length > 0) useLedger.getState().setQuotes(got);
  const ok = main.status === 'fulfilled';
  usePrimeStatus.setState({ [symbol]: ok ? 'ok' : 'failed' });
  return ok;
}
