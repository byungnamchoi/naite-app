// What the notices and 설정 say about data sources, shared by the app (env.ts) and the web pages (site.ts).
// Pure: no React, no device APIs, so scripts/build-site.mjs can run it under Node.

import type { DataSources, SourceFacts } from '@/config/data-sources';
import { sourceFacts } from '@/config/data-sources';
import { formatYmd } from '@/lib/format';
import { US_POPULAR } from '@/services/instruments/curated';

/** The header fields of assets/data/krx-listing.json that the notices cite. */
export type ListingSummary = { generatedAt: string; source: string; count: number };

export const buildSourceFacts = (sources: DataSources, listing: ListingSummary | null): SourceFacts =>
  sourceFacts(
    sources,
    listing ? { date: formatYmd(listing.generatedAt), source: listing.source, count: listing.count } : null,
    US_POPULAR.length,
  );
