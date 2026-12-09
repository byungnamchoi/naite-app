import { CircleAlert, ListOrdered, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import type { FxRate } from '@/domain/fx';
import { autoFxOn } from '@/domain/fx';
import type { Position } from '@/domain/portfolio';
import { rateLine } from '@/features/fx/rate-line';
import { formatAsOf } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { refreshQuotes, usePriceStatus } from '@/store/prices';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';

import { openPrices, PriceReminder } from './price-reminder';

/**
 * Where prices stand. A build that fetches: refreshing, refreshed, or failed with the last known
 * prices kept, and a refresh button. A build that does not: what it does instead, a reminder when
 * a typed price is getting old, and 가격 한꺼번에 입력. Under it, the USD/KRW rate in use and
 * where it came from ("참고 환율 1,317.59원 · 12월 9일 기준").
 */
export function PriceStatus({ fx, positions }: { fx: FxRate | null; positions: readonly Position[] }) {
  const status = usePriceStatus((s) => s.status);
  const autoFx = useLedger((s) => autoFxOn(s.settings, CAN.fetchFx));
  const heldUsd = positions.some((p) => p.currency === 'USD');

  return (
    <View style={styles.wrap}>
      {status.state === 'loading' ? <Alert description={ko.invest.refreshing} live="polite" /> : null}
      {status.state === 'done' && status.reason ? (
        <Alert icon={CircleAlert} description={ko.invest.refreshFailed(ko.priceError[status.reason])} live="polite" />
      ) : null}
      {/* 가격 한꺼번에 입력 sits right under it in every build that can show it. */}
      <PriceReminder positions={positions} action={false} />
      {CAN.fetchQuotes ? null : (
        <Text size="sm" tone="muted-foreground" {...KEEP_WORDS}>
          {ko.invest.manualNote}
        </Text>
      )}
      <View style={styles.row}>
        <View style={styles.text}>
          {status.state === 'done' && status.ok > 0 ? (
            <Text size="xs" tone="muted-foreground" aria-live="polite" {...KEEP_WORDS}>
              {ko.invest.refreshed(status.ok, formatAsOf(status.at))}
            </Text>
          ) : null}
          {fx ? (
            <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
              {rateLine(fx)}
            </Text>
          ) : !autoFx && heldUsd ? (
            <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
              {ko.invest.fxNone}
            </Text>
          ) : null}
        </View>
        {CAN.fetchQuotes ? (
          <Button
            label={ko.common.refresh}
            icon={RefreshCw}
            size="sm"
            variant="outline"
            disabled={status.state === 'loading'}
            onPress={() => void refreshQuotes()}
          />
        ) : null}
      </View>
      {CAN.fetchQuotes && autoFx ? null : (
        <Button label={ko.invest.setPrices} hint={ko.invest.setPricesHint} icon={ListOrdered} variant="outline" onPress={openPrices} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  text: { flex: 1, gap: space[0.5] },
});
