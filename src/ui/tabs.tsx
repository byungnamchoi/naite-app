import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
import { useStacked } from './use-stacked';
import { useColors } from './use-theme';

export type TabOption<K extends string> = { key: K; label: string };

/**
 * shadcn Tabs (list + triggers). role="tablist"/"tab" with aria-selected.
 * Use it when the choice swaps the content below; for a plain choice use ToggleGroup.
 */
export function Tabs<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly TabOption<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const colors = useColors();
  // At accessibility text sizes a label can be wider than an equal share of the row ("즐겨찾기"):
  // there each tab takes its own width and the row wraps, instead of the word breaking in two.
  // The key gives a fresh row when the size changes: iOS kept the wrapped widths otherwise.
  const stacked = useStacked();
  return (
    <View
      key={stacked ? 'wrap' : 'row'}
      role="tablist"
      aria-label={label}
      style={[styles.list, stacked && styles.wrap, { backgroundColor: colors.muted }]}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            role="tab"
            aria-selected={selected}
            onPress={() => onChange(o.key)}
            style={[
              styles.trigger,
              stacked ? styles.natural : styles.equal,
              selected && { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <Text weight="medium" tone={selected ? 'foreground' : 'muted-foreground'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', borderRadius: radius.lg, padding: 3, gap: 2 },
  wrap: { flexWrap: 'wrap' },
  equal: { flex: 1 },
  // Not `flex: 1`: Yoga reads that as a zero basis even beside flexBasis 'auto', so nothing wraps.
  natural: { flexGrow: 1 },
  trigger: {
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
