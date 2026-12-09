// shadcn Card family. One file because the parts only make sense together.

import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { Heading } from './heading';
import { Text } from './text';
import { KEEP_WORDS } from './typography';
import { radius, space } from './tokens';
import { useStacked } from './use-stacked';
import { useColors } from './use-theme';

type Box = { children: ReactNode; style?: StyleProp<ViewStyle> };

/** Flat surface, 1px border, rounded-xl, no shadow. */
export function Card({ children, style }: Box) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>;
}

/** Title and description on the left, an optional `action` on the right. */
export function CardHeader({ children, action }: { children: ReactNode; action?: ReactNode }) {
  // At accessibility text sizes the action goes under the title, or it squeezes the title to a letter a line.
  const stacked = useStacked();
  return (
    <View style={[styles.header, stacked && action ? styles.headerStacked : null]}>
      <View style={styles.headerText}>{children}</View>
      {action}
    </View>
  );
}

export function CardTitle({ children, level = 2 }: { children: ReactNode; level?: 2 | 3 }) {
  return (
    <Heading level={level} size="base">
      {children}
    </Heading>
  );
}

export function CardDescription({ children }: { children: ReactNode }) {
  return (
    <Text tone="muted-foreground" {...KEEP_WORDS}>
      {children}
    </Text>
  );
}

export function CardContent({ children, style }: Box) {
  return <View style={[styles.content, style]}>{children}</View>;
}

export function CardFooter({ children, style }: Box) {
  return <View style={[styles.footer, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.xl, paddingVertical: space[5], gap: space[4] },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingHorizontal: space[5] },
  headerText: { flex: 1, gap: space[1] },
  headerStacked: { flexDirection: 'column', alignItems: 'stretch' },
  content: { paddingHorizontal: space[5], gap: space[3] },
  footer: { paddingHorizontal: space[5], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
});
