import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { InstrumentSheet } from '@/features/instruments/instrument-sheet';

/** /instrument adds to the list; /instrument?pick=<request> also hands the choice back to the form that asked. */
export default function InstrumentRoute() {
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/invest')), []);
  return <InstrumentSheet close={close} pick={pick || undefined} />;
}
