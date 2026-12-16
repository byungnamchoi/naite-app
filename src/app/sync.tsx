import { Redirect, router } from 'expo-router';
import { useCallback } from 'react';

import { SyncSheet } from '@/features/sync/sync-sheet';
import { syncController } from '@/store/sync';

export default function SyncRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  // A build without sync has no such screen: an old link lands on 홈.
  if (!syncController) return <Redirect href="/" />;
  return <SyncSheet sync={syncController} close={close} />;
}
