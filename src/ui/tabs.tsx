import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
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
  return (
    <View role="tablist" aria-label={label} style={[styles.list, { backgroundColor: colors.muted }]}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            role="tab"
            aria-selected={selected}
            onPress={() => onChange(o.key)}
            style={[styles.trigger, selected && { backgroundColor: colors.background, borderColor: colors.border }]}>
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
  trigger: {
    flex: 1,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
