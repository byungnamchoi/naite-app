import type { FxSnapshot, Instrument, Quote } from '@/domain/types';

export type PriceErrorKind = 'invalid_symbol' | 'network' | 'timeout' | 'not_found' | 'unsupported' | 'bad_response';

/** Carries only a kind: no URL, symbol or payload, so nothing leaks into logs. */
export class PriceError extends Error {
  constructor(readonly kind: PriceErrorKind) {
    super(kind);
    this.name = 'PriceError';
  }
}

export type QuoteResult = {
  quote: Quote;
  /** null for non-instruments such as the USD/KRW rate. */
  instrument: Instrument | null;
};

/** Prices for instruments (and, from a source that has one, the USD/KRW pair as a symbol). */
export interface QuoteClient {
  quote(symbol: string): Promise<QuoteResult>;
}

/** Instrument search beyond what ships with the app. */
export interface SearchClient {
  search(query: string): Promise<Instrument[]>;
}

/** Reference rates of FX_CURRENCIES against 원, parsed into a snapshot in the client. */
export interface FxClient {
  rates(): Promise<FxSnapshot>;
}

/**
 * A source that does both quotes and search. Requests carry a ticker symbol or a search term,
 * nothing else. Responses are parsed into domain types in the client and nowhere else.
 */
export type PriceProvider = QuoteClient & SearchClient;
