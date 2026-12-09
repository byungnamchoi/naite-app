import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { QuoteSheet } from '@/features/instruments/quote-sheet';
import { useLedger } from '@/store/ledger';

export default function QuoteRoute() {
  const { symbol } = useLocalSearchParams<{ symbol?: string }>();
  const instruments = useLedger((s) => s.instruments);
  // Held once, so removing the instrument does not blank the sheet while it closes.
  const [instrument] = useState(() => (symbol ? instruments[symbol] : undefined));
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/invest')), []);
  useEffect(() => {
    if (!instrument) close();
  }, [instrument, close]);
  return instrument ? <QuoteSheet instrument={instrument} close={close} /> : null;
}
