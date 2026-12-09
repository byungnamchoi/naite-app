// List family: <ul>/<li> on web, list semantics for screen readers on native.

import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { space, TOUCH } from './tokens';
import { useColors } from './use-theme';

export function List({ label, children, style }: { label?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View role="list" aria-label={label} style={style}>
      {children}
    </View>
  );
}

/** A row with a hairline between items. `divider={false}` on the last one. */
export function ListItem({ children, divider = true, style }: { children: ReactNode; divider?: boolean; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View
      role="listitem"
      style={[styles.item, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { minHeight: TOUCH, paddingVertical: space[3], flexDirection: 'row', alignItems: 'center', gap: space[3] },
});
