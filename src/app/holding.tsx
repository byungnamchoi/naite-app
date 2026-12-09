import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { HoldingSheet } from '@/features/invest/holding-sheet';
import { useLedger } from '@/store/ledger';

/** /holding?symbol=…: one instrument's sheet, opened from its row on 투자. */
export default function HoldingRoute() {
  const { symbol } = useLocalSearchParams<{ symbol?: string }>();
  const instruments = useLedger((s) => s.instruments);
  // Held once, so removing the instrument does not blank the sheet while it closes.
  const [instrument] = useState(() => (symbol ? instruments[symbol] : undefined));
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/invest')), []);
  useEffect(() => {
    if (!instrument) close();
  }, [instrument, close]);
  return instrument ? <HoldingSheet instrument={instrument} close={close} /> : null;
}
