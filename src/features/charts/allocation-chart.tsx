import { StyleSheet, View } from 'react-native';

import type { Market, Valuation } from '@/domain/portfolio';
import { marketOf } from '@/domain/portfolio';
import type { Instrument } from '@/domain/types';
import { formatPct } from '@/lib/format';
import { ko } from '@/strings/ko';
import { List, ListItem } from '@/ui/list';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import type { ColorToken } from '@/ui/tokens';
import { radius, space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { ChartLegend } from './chart-legend';

/** Two markets in neutral inks, so they never collide with the cash-flow series colors. */
const MARKET_TONE: Record<Market, ColorToken> = { domestic: 'primary', overseas: 'muted-foreground' };
const MARKET_LABEL: Record<Market, string> = { domestic: ko.market.KRW, overseas: ko.market.USD };

/**
 * Domestic vs overseas as one segmented bar, then each holding's weight.
 * The bars are decorative: every number is also printed as text in the list.
 */
export function AllocationChart({ valuation, instruments }: { valuation: Valuation; instruments: Record<string, Instrument> }) {
  const colors = useColors();
  const total = valuation.valueKRW;
  const markets = (['domestic', 'overseas'] as const).filter((m) => valuation.byMarket[m] > 0);
  const share = (m: Market) => formatPct((valuation.byMarket[m] / total) * 100, { sign: false });

  return (
    <View style={styles.wrap}>
      <View aria-hidden style={styles.bar}>
        {markets.map((m) => (
          <View key={m} style={{ flex: valuation.byMarket[m], backgroundColor: colors[MARKET_TONE[m]], borderRadius: radius.sm }} />
        ))}
      </View>
      <ChartLegend items={markets.map((m) => ({ label: `${MARKET_LABEL[m]} ${share(m)}`, color: colors[MARKET_TONE[m]] }))} />
      <List label={ko.home.allocation}>
        {valuation.positions.map((p, i) => (
          <ListItem key={p.symbol} divider={i < valuation.positions.length - 1} style={styles.item}>
            <View style={styles.itemHead}>
              <Text weight="medium" numberOfLines={1} style={styles.flex}>
                {instruments[p.symbol]?.name ?? p.symbol}
              </Text>
              <Money value={p.valueKRW} tone="muted-foreground" size="xs" />
              <Text tabular weight="medium" style={styles.pct}>
                {formatPct(p.weight * 100, { sign: false })}
              </Text>
            </View>
            <View aria-hidden style={[styles.track, { backgroundColor: colors.muted }]}>
              <View style={[styles.fill, { width: `${p.weight * 100}%`, backgroundColor: colors[MARKET_TONE[marketOf(p.currency)]] }]} />
            </View>
          </ListItem>
        ))}
      </List>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  bar: { flexDirection: 'row', height: 10, gap: 2 },
  item: { flexDirection: 'column', alignItems: 'stretch', gap: space[2] },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  flex: { flex: 1 },
  pct: { minWidth: 56, textAlign: 'right' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
