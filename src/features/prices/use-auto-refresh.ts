import { useEffect } from 'react';
import { AppState } from 'react-native';

import { CAN } from '@/config/data-sources';
import { useLedger } from '@/store/ledger';
import { refreshQuotes } from '@/store/prices';

const STALE_MS = 10 * 60 * 1000;
let lastRefresh = 0;

async function refreshIfStale() {
  if (Date.now() - lastRefresh < STALE_MS) return;
  if (await refreshQuotes()) lastRefresh = Date.now();
}

/**
 * Refreshes quotes on open, when instruments are added, and on return after 10+ minutes.
 * Does nothing in a build with nothing to fetch.
 */
export function useAutoRefresh() {
  const instrumentCount = useLedger((s) => Object.keys(s.instruments).length);
  useEffect(() => {
    if (CAN.refresh && instrumentCount > 0) void refreshIfStale();
  }, [instrumentCount]);
  useEffect(() => {
    if (!CAN.refresh) return;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refreshIfStale());
    return () => sub.remove();
  }, []);
}
