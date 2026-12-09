import { router } from 'expo-router';
import { useCallback } from 'react';

import { PricesSheet } from '@/features/invest/prices-sheet';

/** /prices: 가격 한꺼번에 입력, opened from 투자. */
export default function PricesRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/invest')), []);
  return <PricesSheet close={close} />;
}
