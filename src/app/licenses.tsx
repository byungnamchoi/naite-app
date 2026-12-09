import { router } from 'expo-router';
import { useCallback } from 'react';

import { LicensesSheet } from '@/features/legal/licenses-sheet';

export default function LicensesRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return <LicensesSheet close={close} />;
}
