// The clients this build talks to, chosen once from src/config/data-sources.ts. A slot set to
// manual or off has no client, so nothing can call the network for it.

import type { ProviderFor, Remote } from '@/config/data-sources';
import { SOURCES } from '@/config/data-sources';

import { eximProxy } from './exim-proxy';
import type { FxClient, QuoteClient, SearchClient } from './provider';
import { yahooFx, yahooProvider } from './yahoo';

// One entry per provider that serves the slot; the types make a missing one a compile error.
const QUOTES: Record<ProviderFor<'quotes'>, (r: Remote<'quotes'>) => QuoteClient> = {
  'yahoo-unofficial': () => yahooProvider,
};
const FX: Record<ProviderFor<'fx'>, (r: Remote<'fx'>) => FxClient> = {
  'yahoo-unofficial': () => yahooFx,
  // parseSources only accepts this provider with a base URL.
  'exim-proxy': (r) => eximProxy(r.baseUrl ?? ''),
};
const SEARCH: Record<ProviderFor<'search'>, (r: Remote<'search'>) => SearchClient> = {
  'yahoo-unofficial': () => yahooProvider,
};

export const quoteClient: QuoteClient | null = SOURCES.quotes === 'manual' ? null : QUOTES[SOURCES.quotes.provider](SOURCES.quotes);
export const fxClient: FxClient | null = SOURCES.fx === 'manual' ? null : FX[SOURCES.fx.provider](SOURCES.fx);
export const searchClient: SearchClient | null = SOURCES.search === 'off' ? null : SEARCH[SOURCES.search.provider](SOURCES.search);
