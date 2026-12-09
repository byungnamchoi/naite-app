import { router } from 'expo-router';
import { CircleAlert, ListOrdered } from 'lucide-react-native';
import { useMemo } from 'react';

import { CAN, PRICE_REMINDER_DAYS } from '@/config/data-sources';
import { rateStale } from '@/domain/fx';
import type { Position } from '@/domain/portfolio';
import { priceReminder } from '@/domain/prices';
import { rateOf } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';

export const openPrices = () => router.push('/prices');

/**
 * What the price reminder says: held instruments whose typed price is over PRICE_REMINDER_DAYS
 * old or missing (in a build that fetches no prices), and, when dollars are held, the rate in use
 * if it is that old too (a reference rate that keeps arriving never is). Empty when all is current.
 */
export function usePriceReminder(positions: readonly Position[]): string[] {
  const quotes = useLedger((s) => s.quotes);
  const entries = useLedger((s) => s.entries);
  const fx = useLedger((s) => s.fx);
  const settings = useLedger((s) => s.settings);
  const heldUsd = positions.some((p) => p.currency === 'USD');
  return useMemo(() => {
    const now = new Date();
    const r = priceReminder(quotes, CAN.fetchQuotes ? [] : positions.map((p) => p.symbol), now, PRICE_REMINDER_DAYS);
    const stale = r.stale.length + (heldUsd && rateStale(rateOf({ quotes, entries, fx, settings }), now, PRICE_REMINDER_DAYS) ? 1 : 0);
    return [
      stale > 0 ? ko.invest.reminderStale(stale, PRICE_REMINDER_DAYS) : null,
      r.missing.length > 0 ? ko.invest.reminderMissing(r.missing.length) : null,
    ].filter((t): t is string => t !== null);
  }, [quotes, entries, fx, settings, positions, heldUsd]);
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
