import { Link } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Position } from '@/domain/portfolio';
import type { Instrument } from '@/domain/types';
import { formatPrice, formatQuantity } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Delta } from '@/ui/delta';
import { Icon } from '@/ui/icon';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import { space, TOUCH } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';
import { useStacked } from '@/ui/use-stacked';

/**
 * One instrument on 투자, read at a glance: the name with its value at the right end, the gain
 * or loss in words right under the value, then quantity and average cost on their own line.
 * Each part has its own line so none is squeezed into a narrow column. The whole row is a
 * link (web <a href>) to the holding's sheet, where trades, prices and removal live.
 */
export function HoldingRow({ instrument, position }: { instrument: Instrument; position: Position | null }) {
  // At accessibility text sizes the value goes under the name instead of beside it.
  const stacked = useStacked();
  return (
    <Link href={{ pathname: '/holding', params: { symbol: instrument.symbol } }} asChild>
      <Pressable role="link" accessibilityHint={ko.invest.openHint} style={styles.row}>
        <View style={styles.body}>
          <View style={stacked ? styles.topStacked : styles.top}>
            <Text weight="medium" lineBreakStrategyIOS="hangul-word" style={[stacked ? null : styles.name, KEEP_WORDS.style]}>
              {instrument.name}
            </Text>
            {position ? <Money value={position.valueKRW} weight="semibold" fit style={stacked ? null : styles.value} /> : null}
          </View>
          {position ? (
            <View style={stacked ? styles.start : styles.end}>
              <Delta amount={position.unrealizedKRW} pct={position.returnPct} words />
            </View>
          ) : null}
          <Text size="xs" tone="muted-foreground" lineBreakStrategyIOS="hangul-word" style={KEEP_WORDS.style}>
            {position
              ? `${ko.invest.quantity} ${formatQuantity(position.quantity)} · ${ko.invest.avgCost} ${formatPrice(position.avgCostNative, position.currency)}`
              : ko.invest.notHeld}
          </Text>
        </View>
        <Icon as={ChevronRight} size={18} tone="muted-foreground" />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: TOUCH, paddingVertical: space[1] },
  body: { flex: 1, gap: space[1] },
  // The name takes what the value leaves; the value keeps its natural width at the right end.
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  topStacked: { gap: space[1] },
  name: { flex: 1 },
  value: { flexShrink: 0, textAlign: 'right' },
  // The badge places itself at the start of a column; its wrapper moves it to the end.
  end: { alignSelf: 'flex-end', maxWidth: '100%' },
  start: { alignSelf: 'flex-start', maxWidth: '100%' },
});
