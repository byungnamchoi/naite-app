import { CircleAlert, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { FxRate } from '@/domain/portfolio';
import { formatAsOf, formatNumber } from '@/lib/format';
import { refreshQuotes, usePriceStatus } from '@/store/prices';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';

/** Where prices stand: refreshing, refreshed, or failed with the last known prices kept. */
export function PriceStatus({ fx }: { fx: FxRate | null }) {
  const status = usePriceStatus((s) => s.status);
  return (
    <View style={styles.wrap}>
      {status.state === 'loading' ? <Alert description={ko.invest.refreshing} live="polite" /> : null}
      {status.state === 'done' && status.reason ? (
        <Alert icon={CircleAlert} description={ko.invest.refreshFailed(ko.priceError[status.reason])} live="polite" />
      ) : null}
      <View style={styles.row}>
        <View style={styles.text}>
          {status.state === 'done' && status.ok > 0 ? (
            <Text size="xs" tone="muted-foreground" aria-live="polite" {...KEEP_WORDS}>
              {ko.invest.refreshed(status.ok, formatAsOf(status.at))}
            </Text>
          ) : null}
          {fx ? (
            <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
              {ko.invest.fx(formatNumber(fx.rate, 2), `${ko.quoteSource[fx.source]} · ${formatAsOf(fx.asOf)}`)}
            </Text>
          ) : null}
        </View>
        <Button
          label={ko.common.refresh}
          icon={RefreshCw}
          size="sm"
          variant="outline"
          disabled={status.state === 'loading'}
          onPress={() => void refreshQuotes()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  text: { flex: 1, gap: space[0.5] },
});
