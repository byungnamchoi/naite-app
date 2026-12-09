// Unofficial Yahoo Finance endpoints. Untrusted input: every field is checked.

import type { Currency, Instrument, InstrumentKind } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import { cleanText, inBounds, LIMITS, parseSymbol, TEXT_LIMITS } from '@/domain/validate';

import { fetchJson } from './http';
import type { FxClient, PriceProvider, QuoteResult } from './provider';
import { PriceError } from './provider';

const BASE = 'https://query1.finance.yahoo.com';
const SEARCH_RE = /^[A-Za-z0-9 .&-]{1,30}$/;
const US_EXCHANGES = new Set(['NMS', 'NGM', 'NCM', 'NYQ', 'PCX', 'ASE', 'BTS']);
const KINDS: Record<string, InstrumentKind> = { EQUITY: 'stock', ETF: 'etf' };

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

const currencyOf = (x: unknown): Currency | null => (x === 'KRW' || x === 'USD' ? x : null);

/** KRX listings carry .KS/.KQ; US listings are recognised by exchange code. */
function listingCurrency(symbol: string, exchange: unknown): Currency | null {
  if (symbol.endsWith('.KS') || symbol.endsWith('.KQ')) return 'KRW';
  return typeof exchange === 'string' && US_EXCHANGES.has(exchange) ? 'USD' : null;
}

function nameOf(r: Rec, fallback: string): string {
  const raw = typeof r.longName === 'string' ? r.longName : typeof r.longname === 'string' ? r.longname : (r.shortName ?? r.shortname);
  return (typeof raw === 'string' && cleanText(raw, TEXT_LIMITS.name)) || fallback;
}

/** `/v8/finance/chart/<symbol>` → quote, plus the instrument when it is a stock or ETF. */
export function parseChart(json: unknown, requested: string, fetchedAt: Date): QuoteResult {
  const chart = isRec(json) && isRec(json.chart) ? json.chart : null;
  if (!chart) throw new PriceError('bad_response');
  const result = Array.isArray(chart.result) ? chart.result[0] : null;
  if (!isRec(result)) throw new PriceError(isRec(chart.error) ? 'not_found' : 'bad_response');
  const meta = isRec(result.meta) ? result.meta : null;
  if (!meta) throw new PriceError('bad_response');

  const symbol = parseSymbol(meta.symbol);
  if (symbol !== requested) throw new PriceError('bad_response');
  const currency = currencyOf(meta.currency);
  if (!currency) throw new PriceError('unsupported');
  const price = meta.regularMarketPrice;
  if (!inBounds(price, LIMITS.price)) throw new PriceError('bad_response');
  const time = meta.regularMarketTime;
  const maxTime = fetchedAt.getTime() / 1000 + 86_400;
  if (typeof time !== 'number' || !Number.isFinite(time) || time < 946_684_800 || time > maxTime) {
    throw new PriceError('bad_response');
  }

  const kind = typeof meta.instrumentType === 'string' ? KINDS[meta.instrumentType] : undefined;
  return {
    quote: { symbol, price, currency, asOf: new Date(time * 1000).toISOString(), source: 'live' },
    instrument: kind ? { symbol, name: nameOf(meta, symbol), currency, kind } : null,
  };
}

/** `/v1/finance/search` → KRX and US stocks/ETFs only. */
export function parseSearch(json: unknown): Instrument[] {
  const quotes = isRec(json) && Array.isArray(json.quotes) ? json.quotes : [];
  const out: Instrument[] = [];
  for (const q of quotes.slice(0, 20)) {
    if (!isRec(q)) continue;
    const symbol = parseSymbol(q.symbol);
    const kind = typeof q.quoteType === 'string' ? KINDS[q.quoteType] : undefined;
    const currency = symbol ? listingCurrency(symbol, q.exchange) : null;
    if (symbol && kind && currency) out.push({ symbol, name: nameOf(q, symbol), currency, kind });
  }
  return out.slice(0, 10);
}

export const yahooProvider: PriceProvider = {
  async quote(raw) {
    const symbol = parseSymbol(raw);
    if (!symbol) throw new PriceError('invalid_symbol');
    const json = await fetchJson(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`);
    return parseChart(json, symbol, new Date());
  },
  async search(raw) {
    const q = raw.trim();
    // Only plain Latin queries leave the device; Yahoo rejects Korean text anyway.
    if (!SEARCH_RE.test(q)) return [];
    const json = await fetchJson(`${BASE}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`);
    return parseSearch(json);
  },
};

/** USD/KRW from the same chart endpoint (KRW=X). */
export const yahooFx: FxClient = {
  usdKrw: async () => (await yahooProvider.quote(USDKRW_SYMBOL)).quote,
};
