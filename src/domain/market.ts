// Which market a code trades on, and the symbol it is stored under. A KRX code is the same
// six characters on 코스피 and 코스닥; only the suffix (.KS / .KQ) tells them apart, so a code
// the listing does not know needs the user to say which.

import type { Currency } from './types';
import { parseSymbol } from './validate';

export const MARKETS = ['kospi', 'kosdaq', 'overseas'] as const;
export type Market = (typeof MARKETS)[number];

/** A KRX code: a digit, then five digits or capitals (newer codes carry letters, e.g. 0091C0). */
export const KR_CODE_RE = /^[0-9][0-9A-Z]{5}$/;

const KRX_SUFFIX = { kospi: '.KS', kosdaq: '.KQ' } as const satisfies Record<Exclude<Market, 'overseas'>, string>;

/** 해외 is dollars; both KRX markets are won. */
export const marketCurrency = (market: Market): Currency => (market === 'overseas' ? 'USD' : 'KRW');

/** The code as typed, without spaces or a KRX suffix ("005930.ks" → "005930"). */
export function normalizeCode(input: string): string {
  const s = input.trim().toUpperCase().replace(/\s+/g, '');
  const krx = /^([0-9][0-9A-Z]{5})\.(KS|KQ)$/.exec(s);
  return krx ? krx[1] : s;
}

/**
 * The symbol a code is stored under on a market, or null when the code cannot trade there:
 * 코스피 and 코스닥 take a KRX code, 해외 takes a ticker that is not one.
 */
export function buildSymbol(input: string, market: Market): string | null {
  const code = normalizeCode(input);
  if (market === 'overseas') return KR_CODE_RE.test(code) ? null : parseSymbol(code);
  return KR_CODE_RE.test(code) ? `${code}${KRX_SUFFIX[market]}` : null;
}

/**
 * The market a form starts on for a typed code: a KRX code's market from the listing, 해외 for a
 * ticker, and none for a KRX code the listing does not have (it could be either market) or for
 * text that is no code at all. `listed` says whether a symbol is in the bundled listing.
 */
export function defaultMarket(input: string, listed: (symbol: string) => boolean): Market | null {
  const code = normalizeCode(input);
  if (KR_CODE_RE.test(code)) {
    if (listed(`${code}${KRX_SUFFIX.kospi}`)) return 'kospi';
    if (listed(`${code}${KRX_SUFFIX.kosdaq}`)) return 'kosdaq';
    return null;
  }
  return parseSymbol(code) ? 'overseas' : null;
}
