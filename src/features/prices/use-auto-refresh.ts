import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useLedger } from '@/store/ledger';
import { refreshQuotes } from '@/store/prices';

const STALE_MS = 10 * 60 * 1000;
let lastRefresh = 0;

async function refreshIfStale() {
  if (Date.now() - lastRefresh < STALE_MS) return;
  if (await refreshQuotes()) lastRefresh = Date.now();
}

/** Refreshes quotes on open, when instruments are added, and on return after 10+ minutes. */
export function useAutoRefresh() {
  const instrumentCount = useLedger((s) => Object.keys(s.instruments).length);
  useEffect(() => {
    if (instrumentCount > 0) void refreshIfStale();
  }, [instrumentCount]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refreshIfStale());
    return () => sub.remove();
  }, []);
}
