import { StyleSheet, View } from 'react-native';

import { radius } from './tokens';
import { useColors } from './use-theme';

/**
 * shadcn Progress: a determinate bar, `value` from 0 to 1. role="progressbar" with the value,
 * so a screen reader can ask for it without hearing every step.
 */
export function Progress({ label, value }: { label: string; value: number }) {
  const colors = useColors();
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <View
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      style={[styles.track, { backgroundColor: colors.muted, borderColor: colors.border }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
