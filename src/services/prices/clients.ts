// The clients this build talks to, chosen once from src/config/data-sources.ts. A slot set to
// manual or off has no client, so nothing can call the network for it.

import type { ProviderFor } from '@/config/data-sources';
import { SOURCES } from '@/config/data-sources';

import { frankfurterFx } from './frankfurter';
import type { FxClient, QuoteClient, SearchClient } from './provider';
import { yahooProvider } from './yahoo';

// One entry per provider that serves the slot; the types make a missing one a compile error.
const QUOTES: Record<ProviderFor<'quotes'>, QuoteClient> = { 'yahoo-unofficial': yahooProvider };
const FX: Record<ProviderFor<'fx'>, FxClient> = { frankfurter: frankfurterFx };
const SEARCH: Record<ProviderFor<'search'>, SearchClient> = { 'yahoo-unofficial': yahooProvider };

export const quoteClient: QuoteClient | null = SOURCES.quotes === 'manual' ? null : QUOTES[SOURCES.quotes.provider];
export const fxClient: FxClient | null = SOURCES.fx === 'manual' ? null : FX[SOURCES.fx.provider];
export const searchClient: SearchClient | null = SOURCES.search === 'off' ? null : SEARCH[SOURCES.search.provider];
