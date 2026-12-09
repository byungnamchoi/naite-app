// shadcn Typography for long-form text (the legal notices): readable size and spacing, selectable.

import type { TextStyle } from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { space } from './tokens';

/**
 * Korean wraps between words, not inside one ("않아/요"): CSS word-break: keep-all on web,
 * the hangul-word strategy on iOS.
 */
export const KEEP_WORDS = {
  lineBreakStrategyIOS: 'hangul-word',
  style: Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as TextStyle) : undefined,
} as const;

/** A body paragraph at base size. Selectable, so a sentence can be copied or looked up. */
export function Paragraph({ children, tone = 'foreground' }: { children: string; tone?: 'foreground' | 'muted-foreground' }) {
  return (
    <Text size="base" tone={tone} selectable {...KEEP_WORDS}>
      {children}
    </Text>
  );
}

/** <ul>/<li>; the bullet is decoration, so screen readers count the items instead. */
export function BulletList({ items }: { items: readonly string[] }) {
  return (
    <View role="list" style={styles.list}>
      {items.map((item) => (
        <View key={item} role="listitem" style={styles.item}>
          <Text size="base" tone="muted-foreground" aria-hidden accessibilityElementsHidden importantForAccessibility="no">
            •
          </Text>
          <Text size="base" selectable lineBreakStrategyIOS="hangul-word" style={[styles.itemText, KEEP_WORDS.style]}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[2] },
  item: { flexDirection: 'row', gap: space[2] },
  itemText: { flex: 1 },
});
