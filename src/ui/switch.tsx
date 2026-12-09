import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { space, TOUCH } from './tokens';
import { useColors } from './use-theme';
import { KEEP_WORDS } from './typography';

/** shadcn Switch with its label. The whole row is the 44pt target; role="switch" + aria-checked. */
export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={label}
      accessibilityHint={description}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={[styles.row, disabled && styles.disabled]}>
      <View style={styles.text}>
        <Text weight="medium">{label}</Text>
        {description ? (
          <Text tone="muted-foreground" size="xs" {...KEEP_WORDS}>
            {description}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.track,
          // Unchecked track keeps a ring-colored edge so the off state reaches 3:1 (WCAG 1.4.11).
          { backgroundColor: checked ? colors.primary : colors.input, borderColor: checked ? colors.primary : colors.ring },
        ]}>
        <View style={[styles.thumb, { backgroundColor: colors.background }, checked && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: TOUCH },
  text: { flex: 1, gap: space[0.5] },
  disabled: { opacity: 0.5 },
  track: { width: 36, height: 20, borderRadius: 10, borderWidth: 1, padding: 1, justifyContent: 'center' },
  thumb: { width: 16, height: 16, borderRadius: 8 },
  thumbOn: { transform: [{ translateX: 16 }] },
});
