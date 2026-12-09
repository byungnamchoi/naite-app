import { ChevronDown, ChevronUp } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';

import { Icon } from './icon';
import { Text } from './text';
import { space, TOUCH } from './tokens';
import { useReduceMotion } from './use-reduce-motion';
import { useStacked } from './use-stacked';

/**
 * A button that shows and hides the region under it (disclosure pattern): aria-expanded,
 * aria-controls, and the words 펼치기/접기 next to the chevron so the state is not a
 * shape alone. `headingLevel` wraps the button in a heading (an accordion header).
 * Closed content is not mounted.
 */
export function Disclosure({
  title,
  summary,
  open,
  onToggle,
  headingLevel,
  children,
}: {
  title: string;
  /** What stays visible while closed, e.g. a month's totals. */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  headingLevel?: 2 | 3;
  children: ReactNode;
}) {
  const id = useId();
  const reduceMotion = useReduceMotion();
  // At accessibility text sizes 펼치기/접기 moves under the title, so the summary keeps the
  // full width instead of a narrow column.
  const stacked = useStacked();
  const toggle = () => {
    if (!reduceMotion && Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggle();
  };
  const trigger = (
    <Pressable
      // A text size change while open swaps the layout; a fresh view avoids a stale native
      // layout where the summary ran past the card edge (seen on iOS after AX5 back to default).
      key={stacked ? 'stacked' : 'row'}
      role="button"
      aria-expanded={open}
      aria-controls={id}
      onPress={toggle}
      style={({ pressed }) => [styles.trigger, stacked && styles.stacked, pressed && styles.pressed]}>
      <View style={stacked ? styles.textStacked : styles.text}>
        <Text weight="semibold" size="base">
          {title}
        </Text>
        {summary ? (
          <Text size="xs" tone="muted-foreground">
            {summary}
          </Text>
        ) : null}
      </View>
      <View style={styles.state} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text size="xs" tone="muted-foreground">
          {open ? ko.common.collapse : ko.common.expand}
        </Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={18} tone="muted-foreground" />
      </View>
    </Pressable>
  );
  return (
    <View>
      {headingLevel ? (
        <View role="heading" aria-level={headingLevel}>
          {trigger}
        </View>
      ) : (
        trigger
      )}
      <View nativeID={id} style={open ? styles.content : null}>
        {open ? children : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: TOUCH, paddingVertical: space[2] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: space[0.5] },
  textStacked: { alignSelf: 'stretch', gap: space[0.5] },
  state: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  content: { gap: space[4], paddingTop: space[2] },
});
