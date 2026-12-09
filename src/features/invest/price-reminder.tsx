import { router } from 'expo-router';
import { CircleAlert, ListOrdered } from 'lucide-react-native';
import { useMemo } from 'react';

import { CAN, PRICE_REMINDER_DAYS } from '@/config/data-sources';
import type { Position } from '@/domain/portfolio';
import { priceReminder } from '@/domain/prices';
import { USDKRW_SYMBOL } from '@/domain/types';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';

export const openPrices = () => router.push('/prices');

/**
 * What the price reminder says, in a build that does not fetch some prices: held instruments
 * whose typed price is over PRICE_REMINDER_DAYS old or missing, and the rate when dollars are
 * held. Empty when everything is current.
 */
export function usePriceReminder(positions: readonly Position[]): string[] {
  const quotes = useLedger((s) => s.quotes);
  const heldUsd = positions.some((p) => p.currency === 'USD');
  return useMemo(() => {
    const symbols = [...(CAN.fetchQuotes ? [] : positions.map((p) => p.symbol)), ...(!CAN.fetchFx && heldUsd ? [USDKRW_SYMBOL] : [])];
    const r = priceReminder(quotes, symbols, new Date(), PRICE_REMINDER_DAYS);
    return [
      r.stale.length > 0 ? ko.invest.reminderStale(r.stale.length, PRICE_REMINDER_DAYS) : null,
      r.missing.length > 0 ? ko.invest.reminderMissing(r.missing.length) : null,
    ].filter((t): t is string => t !== null);
  }, [quotes, positions, heldUsd]);
}

/**
 * 가격 확인 with 가격 한꺼번에 입력 one tap away. `action` is off where that button already sits
 * right under the reminder (투자).
 */
export function PriceReminder({ positions, action = true }: { positions: readonly Position[]; action?: boolean }) {
  const lines = usePriceReminder(positions);
  if (lines.length === 0) return null;
  return (
    <Alert
      icon={CircleAlert}
      title={ko.invest.reminderTitle}
      description={lines.join(' ')}
      action={
        action ? (
          <Button
            label={ko.invest.setPrices}
            hint={ko.invest.setPricesHint}
            icon={ListOrdered}
            size="sm"
            variant="outline"
            onPress={openPrices}
          />
        ) : null
      }
    />
  );
}
