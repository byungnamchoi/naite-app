import { Check } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { TagColor } from '@/domain/types';

import { Text } from './text';
import { radius, space, TAG_COLORS, TOUCH } from './tokens';
import { useTheme } from './use-theme';

/**
 * shadcn Toggle as a pill: a button with aria-pressed, for picking several of a set
 * (tags, filter values). Pressed shows a check mark and a ring as well as the fill,
 * so the state never rests on color. `color` paints it in a tag's palette pair.
 */
export function Toggle({
  label,
  pressed,
  onPressedChange,
  color,
  accessibilityLabel,
  ref,
}: {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  color?: TagColor;
  accessibilityLabel?: string;
  ref?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const { colors, scheme } = useTheme();
  const tag = color ? TAG_COLORS[scheme][color] : null;
  const bg = tag ? tag.bg : pressed ? colors.primary : colors.background;
  const fg = tag ? tag.fg : pressed ? colors['primary-foreground'] : colors.foreground;
  return (
    <Pressable
      ref={ref}
      role="button"
      aria-pressed={pressed}
      aria-label={accessibilityLabel}
      onPress={() => onPressedChange(!pressed)}
      style={({ pressed: down }) => [
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: pressed ? colors.foreground : tag ? 'transparent' : colors.input,
          borderWidth: pressed && tag ? 2 : 1,
          opacity: down ? 0.8 : 1,
        },
      ]}>
      {pressed ? (
        <Check size={16} color={fg} strokeWidth={2.5} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />
      ) : null}
      <Text weight="medium" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A tag's name on its palette color, for rows and summaries. Static text. */
export function TagLabel({ name, color }: { name: string; color: TagColor }) {
  const { scheme } = useTheme();
  const p = TAG_COLORS[scheme][color];
  return (
    <Text size="xs" weight="medium" numberOfLines={1} style={[styles.label, { backgroundColor: p.bg, color: p.fg }]}>
      {name}
    </Text>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingHorizontal: space[4],
    borderRadius: radius.full,
  },
  label: { paddingHorizontal: space[2], paddingVertical: space[0.5], borderRadius: radius.sm, overflow: 'hidden', flexShrink: 1 },
});
