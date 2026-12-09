import { create } from 'zustand';

import type { Quote } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import type { PriceErrorKind, PriceProvider } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';
import { yahooProvider } from '@/services/prices/yahoo';

import { useLedger } from './ledger';

export type RefreshStatus =
  { state: 'idle' } | { state: 'loading' } | { state: 'done'; at: string; ok: number; failed: number; reason: PriceErrorKind | null };

export const usePriceStatus = create<{ status: RefreshStatus }>(() => ({ status: { state: 'idle' } }));

export const priceProvider: PriceProvider = yahooProvider;

/** Symbols worth pricing: every added instrument, plus USD/KRW when any is in dollars. */
function symbolsToPrice(): string[] {
  const { instruments } = useLedger.getState();
  const list = Object.values(instruments);
  const symbols = list.map((i) => i.symbol);
  return list.some((i) => i.currency === 'USD') ? [...symbols, USDKRW_SYMBOL] : symbols;
}

/** Fetches what it can; failures keep the last known price. False when there was nothing to fetch. */
export async function refreshQuotes(): Promise<boolean> {
  if (usePriceStatus.getState().status.state === 'loading') return false;
  const symbols = symbolsToPrice();
  if (symbols.length === 0) return false;
  usePriceStatus.setState({ status: { state: 'loading' } });
  const results = await Promise.allSettled(symbols.map((s) => priceProvider.quote(s)));
  const quotes: Quote[] = [];
  let reason: PriceErrorKind | null = null;
  for (const r of results) {
    if (r.status === 'fulfilled') quotes.push(r.value.quote);
    else reason = r.reason instanceof PriceError ? r.reason.kind : 'network';
  }
  if (quotes.length > 0) useLedger.getState().setQuotes(quotes);
  usePriceStatus.setState({
    status: { state: 'done', at: new Date().toISOString(), ok: quotes.length, failed: symbols.length - quotes.length, reason },
  });
  return true;
}

export type PrimeState = 'loading' | 'ok' | 'failed';

/** Per symbol: the first price fetch for an instrument just added or picked, so a form can say when to type it. */
export const usePrimeStatus = create<Record<string, PrimeState>>(() => ({}));

/**
 * Fetches a first price for an instrument, and the USD/KRW rate when it is in dollars and no
 * rate is known yet. A failure only leaves the price to be typed; it never blocks adding.
 */
export async function primeQuote(symbol: string): Promise<boolean> {
  const { instruments, quotes } = useLedger.getState();
  const needFx = instruments[symbol]?.currency === 'USD' && !quotes[USDKRW_SYMBOL];
  usePrimeStatus.setState({ [symbol]: 'loading' });
  const [main, fx] = await Promise.allSettled([priceProvider.quote(symbol), needFx ? priceProvider.quote(USDKRW_SYMBOL) : null]);
  const got: Quote[] = [];
  if (main.status === 'fulfilled') got.push(main.value.quote);
  if (fx.status === 'fulfilled' && fx.value) got.push(fx.value.quote);
  if (got.length > 0) useLedger.getState().setQuotes(got);
  const ok = main.status === 'fulfilled';
  usePrimeStatus.setState({ [symbol]: ok ? 'ok' : 'failed' });
  return ok;
}
