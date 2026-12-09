import { router } from 'expo-router';
import { useCallback } from 'react';

import { BackupSheet } from '@/features/backup/backup-sheet';

export default function BackupRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return <BackupSheet close={close} />;
}
