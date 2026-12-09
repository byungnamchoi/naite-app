// Instrument search: the bundled KRX listing (when the build ships it) and the curated US list
// (offline, any language, web too), merged with the remote search for Latin text when there is one.

import { KR_CODE_RE } from '@/domain/market';
import type { Instrument, InstrumentKind, Quote } from '@/domain/types';
import { parseSymbol } from '@/domain/validate';
import type { PriceErrorKind, QuoteClient, SearchClient } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';

import { KR_ALIASES, POPULAR_SYMBOLS, US_POPULAR } from './curated';
import { KRX_LISTING } from './listing';
import type { Searchable, SearchIndex } from './match';
import { buildIndex, matchIndex } from './match';

const REMOTE_TIMEOUT_MS = 5000;
const KINDS: Record<string, InstrumentKind> = { stock: 'stock', etf: 'etf' };
const MARKETS = new Set(['KS', 'KQ']);

/** The generated listing is our own build output, but a malformed row is skipped rather than trusted. */
function krItems(): Searchable[] {
  const out: Searchable[] = [];
  (KRX_LISTING?.items ?? []).forEach((row, rank) => {
    if (!Array.isArray(row)) return;
    const [code, name, market, kind, alias] = row as unknown[];
    if (typeof code !== 'string' || !KR_CODE_RE.test(code) || typeof name !== 'string' || !name) return;
    if (typeof market !== 'string' || !MARKETS.has(market) || typeof kind !== 'string' || !KINDS[kind]) return;
    const names = [name, ...(typeof alias === 'string' ? [alias] : []), ...(KR_ALIASES[code] ?? [])];
    out.push({ instrument: { symbol: `${code}.${market}`, name, currency: 'KRW', kind: KINDS[kind] }, code, names, rank });
  });
  return out;
}

const usItems = (): Searchable[] =>
  US_POPULAR.map((u, i) => ({
    instrument: { symbol: u.symbol, name: u.name, currency: 'USD', kind: u.kind },
    names: [u.name, ...u.aliases],
    // Interleaved with the largest KRX listings, so a shared word ("S&P500") shows both markets.
    rank: i * 4,
  }));

let index: SearchIndex | null = null;
let bySymbol: Map<string, Instrument> | null = null;

/** Built on first use: about 4,000 rows, a few milliseconds. */
function getIndex(): SearchIndex {
  index ??= buildIndex([...krItems(), ...usItems()]);
  return index;
}

export function knownInstrument(symbol: string): Instrument | undefined {
  bySymbol ??= new Map(getIndex().map((i) => [i.instrument.symbol, i.instrument]));
  return bySymbol.get(symbol);
}

/** The listing's date, size and source, or null when this build does not ship it. */
export const listingInfo = KRX_LISTING
  ? { generatedAt: KRX_LISTING.generatedAt, count: KRX_LISTING.counts.total, source: KRX_LISTING.source }
  : null;

export function popularInstruments(): Instrument[] {
  return POPULAR_SYMBOLS.map(knownInstrument).filter((i): i is Instrument => i !== undefined);
}

/** Instant, offline matches. */
export function searchLocal(query: string, limit = 30): Instrument[] {
  return matchIndex(getIndex(), query, limit);
}

/** Only plain Latin/digit text goes to the network; Korean never leaves the device. */
export const isRemoteQuery = (query: string) => /^[A-Za-z0-9 .&-]{2,30}$/.test(query.trim());

export type SearchOutcome = { results: Instrument[]; remote: 'skipped' | 'ok' | PriceErrorKind };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new PriceError('timeout')), ms);
    promise.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e: unknown) => (clearTimeout(timer), reject(e)),
    );
  });
}

/**
 * Local matches, then the price source's matches that the local data does not
 * already have. A KRX hit from the remote side takes the listing's Korean name.
 */
export async function searchInstruments(query: string, provider: SearchClient): Promise<SearchOutcome> {
  const local = searchLocal(query);
  if (!isRemoteQuery(query)) return { results: local, remote: 'skipped' };
  try {
    const remote = await withTimeout(provider.search(query.trim()), REMOTE_TIMEOUT_MS);
    const seen = new Set(local.map((i) => i.symbol));
    const extra = remote.filter((i) => !seen.has(i.symbol)).map((i) => knownInstrument(i.symbol) ?? i);
    return { results: [...local, ...extra], remote: 'ok' };
  } catch (e) {
    return { results: local, remote: e instanceof PriceError ? e.kind : 'network' };
  }
}

/**
 * What a typed code could mean, most likely first: a known listing, else a
 * six-character KRX code on KOSPI then KOSDAQ, else a ticker as typed.
 */
export function symbolCandidates(input: string): string[] {
  const s = input.trim().toUpperCase().replace(/\s+/g, '');
  if (KR_CODE_RE.test(s)) {
    const known = [`${s}.KS`, `${s}.KQ`].filter((sym) => knownInstrument(sym));
    return known.length > 0 ? known : [`${s}.KS`, `${s}.KQ`];
  }
  const symbol = parseSymbol(s);
  return symbol ? [symbol] : [];
}

export type Resolved =
  { ok: true; instrument: Instrument; quote: Quote } | { ok: false; symbol: string; reason: PriceErrorKind; known: Instrument | undefined };

/**
 * Confirms a typed code by fetching its price: KOSPI, then KOSDAQ for an
 * unknown six-digit code. Null when the text cannot be a code at all.
 */
export async function resolveSymbol(input: string, provider: QuoteClient): Promise<Resolved | null> {
  const candidates = symbolCandidates(input);
  if (candidates.length === 0) return null;
  let reason: PriceErrorKind = 'not_found';
  for (const symbol of candidates) {
    try {
      const { quote, instrument } = await provider.quote(symbol);
      const named = knownInstrument(symbol) ?? instrument;
      // An index or currency has a price but is not something to hold.
      if (!named) return { ok: false, symbol, reason: 'unsupported', known: undefined };
      return { ok: true, instrument: named, quote };
    } catch (e) {
      reason = e instanceof PriceError ? e.kind : 'network';
      // Only "no such symbol" is worth trying the next market for.
      if (reason !== 'not_found') break;
    }
  }
  return { ok: false, symbol: candidates[0], reason, known: knownInstrument(candidates[0]) };
}
