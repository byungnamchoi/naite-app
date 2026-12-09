import { useEffect, useMemo, useState } from 'react';

import type { Instrument } from '@/domain/types';
import type { SearchOutcome } from '@/services/instruments/search';
import { isRemoteQuery, popularInstruments, searchInstruments, searchLocal } from '@/services/instruments/search';
import type { PriceErrorKind } from '@/services/prices/provider';
import { searchClient } from '@/services/prices/clients';

const DEBOUNCE_MS = 300;

export type RemoteState = { state: 'idle' } | { state: 'loading' } | { state: 'done' } | { state: 'failed'; reason: PriceErrorKind };

/**
 * Local matches on every keystroke (offline, any language, web too); for Latin
 * text, the merged local + remote list after a pause in typing.
 */
export function useInstrumentSearch(query: string) {
  const q = query.trim();
  const remoteEligible = searchClient !== null && isRemoteQuery(q);
  const local = useMemo((): Instrument[] => (q ? searchLocal(q) : popularInstruments()), [q]);
  const [merged, setMerged] = useState<{ query: string; outcome: SearchOutcome } | null>(null);

  useEffect(() => {
    if (!remoteEligible || !searchClient) return;
    const client = searchClient;
    let cancelled = false;
    const timer = setTimeout(() => {
      void searchInstruments(q, client).then((outcome) => !cancelled && setMerged({ query: q, outcome }));
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, remoteEligible]);

  // Only the answer for the current text counts; older ones are ignored.
  const current = remoteEligible && merged?.query === q ? merged.outcome : null;
  const remoteState: RemoteState = !remoteEligible
    ? { state: 'idle' }
    : !current
      ? { state: 'loading' }
      : current.remote === 'ok' || current.remote === 'skipped'
        ? { state: 'done' }
        : { state: 'failed', reason: current.remote };

  return { results: current?.results ?? local, remoteState, isPopular: q === '' };
}
