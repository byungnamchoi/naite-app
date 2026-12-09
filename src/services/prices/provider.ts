import type { Instrument, Quote } from '@/domain/types';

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

/**
 * The only door to market data. Requests carry a ticker symbol or a search
 * term, nothing else. Responses are parsed into domain types here and nowhere else.
 */
export interface PriceProvider {
  quote(symbol: string): Promise<QuoteResult>;
  search(query: string): Promise<Instrument[]>;
}
