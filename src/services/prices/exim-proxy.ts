// Reserved: the 한국수출입은행 exchange-rate API through our own server, which holds the API key.
// The server's contract, so the app never needs to change when it is built:
//   GET <EXPO_PUBLIC_NAITE_FX_URL>/usdkrw  →  { "rate": 1385.2, "asOf": "2026-12-09T02:00:00Z" }
// The request carries nothing about the user; the response is checked like any other.

import type { Quote } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import { inBounds, LIMITS } from '@/domain/validate';

import { fetchJson } from './http';
import type { FxClient } from './provider';
import { PriceError } from './provider';

/** The proxy's answer → a quote. `asOf` must be a real time no later than a day after `fetchedAt`. */
export function parseProxyRate(json: unknown, fetchedAt: Date): Quote {
  const r = typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : null;
  if (!r || !inBounds(r.rate, LIMITS.fxRate) || typeof r.asOf !== 'string') throw new PriceError('bad_response');
  const t = Date.parse(r.asOf);
  if (!Number.isFinite(t) || t < Date.UTC(2000, 0, 1) || t > fetchedAt.getTime() + 86_400_000) throw new PriceError('bad_response');
  return { symbol: USDKRW_SYMBOL, price: r.rate, currency: 'KRW', asOf: new Date(t).toISOString(), source: 'live' };
}

export const eximProxy = (baseUrl: string): FxClient => ({
  usdKrw: async () => parseProxyRate(await fetchJson(`${baseUrl}/usdkrw`), new Date()),
});
