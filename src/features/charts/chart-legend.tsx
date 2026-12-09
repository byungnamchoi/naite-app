import { StyleSheet, View } from 'react-native';

import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

export type LegendItem = { label: string; color: string; dashed?: boolean };

/** Series names next to their swatches. Decorative swatches; the text carries meaning. */
export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.label} style={styles.item}>
          <View
            aria-hidden
            style={item.dashed ? [styles.dash, { borderColor: item.color }] : [styles.swatch, { backgroundColor: item.color }]}
          />
          <Text size="xs" tone="muted-foreground">
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space[4] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[1.5] },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  dash: { width: 14, height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
});
