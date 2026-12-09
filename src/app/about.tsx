import { router } from 'expo-router';
import { useCallback } from 'react';

import { AboutSheet } from '@/features/legal/about-sheet';

export default function AboutRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return <AboutSheet close={close} />;
}
