import { router } from 'expo-router';
import { useCallback } from 'react';

import { SettingsSheet } from '@/features/settings/settings-sheet';

export default function SettingsRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return <SettingsSheet close={close} />;
}
