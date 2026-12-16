import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useLedger } from '@/store/ledger';
import { syncController } from '@/store/sync';

/**
 * Starts sync once the ledger has loaded, and runs it when the app comes back to the foreground.
 * A build without sync does nothing here.
 */
export function useSyncLifecycle() {
  const hydrated = useLedger((s) => s.hydrated);
  useEffect(() => {
    if (syncController && hydrated) void syncController.start();
  }, [hydrated]);
  useEffect(() => {
    const sync = syncController;
    if (!sync) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync.onForeground();
    });
    return () => sub.remove();
  }, []);
}
