import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { EntrySheet } from '@/features/ledger/entry-sheet';
import type { EntryRouteParams } from '@/features/ledger/use-entry-form';
import { useEntryFormMode } from '@/features/ledger/use-entry-form';

export default function EntryRoute() {
  const params = useLocalSearchParams<EntryRouteParams>();
  const mode = useEntryFormMode(params);
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  useEffect(() => {
    if (!mode) close();
  }, [mode, close]);
  if (!mode) return null;
  return <EntrySheet mode={mode} close={close} />;
}
