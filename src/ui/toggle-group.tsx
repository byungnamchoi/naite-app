import type { ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
import { KEEP_WORDS } from './typography';
import { useColors } from './use-theme';

/**
 * shadcn ToggleGroup (type="single"): one choice out of a few.
 * role="radiogroup"/"radio" with aria-checked. `wrap` lays out many options as pills.
 */
export function ToggleGroup<K extends string>({
  label,
  options,
  value,
  onChange,
  wrap,
  itemRef,
}: {
  label: string;
  options: readonly { key: K; label: string; accessibilityLabel?: string }[];
  value: K | null;
  onChange: (key: K) => void;
  wrap?: boolean;
  /** Lets the caller move focus to an option, e.g. one it just created. */
  itemRef?: (key: K, el: ComponentRef<typeof Pressable> | null) => void;
}) {
  const colors = useColors();
  return (
    <View role="radiogroup" aria-label={label} style={wrap ? styles.wrap : styles.row}>
      {options.map((o) => {
        const checked = o.key === value;
        return (
          <Pressable
            key={o.key}
            ref={itemRef ? (el) => itemRef(o.key, el) : undefined}
            role="radio"
            aria-checked={checked}
            aria-label={o.accessibilityLabel}
            onPress={() => onChange(o.key)}
            style={[
              styles.item,
              wrap ? styles.pill : styles.flex,
              {
                backgroundColor: checked ? colors.primary : colors.background,
                borderColor: checked ? colors.primary : colors.input,
              },
            ]}>
            <Text weight="medium" tone={checked ? 'primary-foreground' : 'foreground'} align="center" {...KEEP_WORDS}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  flex: { flex: 1 },
  item: {
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  pill: { paddingHorizontal: space[4], borderRadius: radius.full },
});
