import { useEffect } from 'react';
import { AppState } from 'react-native';

import { CAN } from '@/config/data-sources';
import { useLedger } from '@/store/ledger';
import { refreshFx } from '@/store/fx';
import { refreshQuotes } from '@/store/prices';

const STALE_MS = 10 * 60 * 1000;
let lastRefresh = 0;

async function refreshIfStale() {
  if (Date.now() - lastRefresh < STALE_MS) return;
  if (await refreshQuotes()) lastRefresh = Date.now();
}

/**
 * Keeps fetched prices and reference rates current: on open, when instruments are added (prices),
 * when 환율 자동으로 받기 is turned on (rates), and on every return to the app. Prices wait 10
 * minutes between refreshes and rates a few hours (fxRefreshDue). A build or setting with nothing
 * to fetch makes no request.
 */
export function useAutoRefresh() {
  const instrumentCount = useLedger((s) => Object.keys(s.instruments).length);
  const autoFx = useLedger((s) => s.hydrated && s.settings.autoFx);
  useEffect(() => {
    if (CAN.fetchQuotes && instrumentCount > 0) void refreshIfStale();
  }, [instrumentCount]);
  useEffect(() => {
    if (autoFx) void refreshFx();
  }, [autoFx]);
  useEffect(() => {
    if (!CAN.network) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (CAN.fetchQuotes) void refreshIfStale();
      void refreshFx();
    });
    return () => sub.remove();
  }, []);
}
