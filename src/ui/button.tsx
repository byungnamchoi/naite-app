import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { Icon } from './icon';
import { Text } from './text';
import type { ColorToken } from './tokens';
import { radius, space, TOUCH } from './tokens';
import { KEEP_WORDS } from './typography';
import { useColors } from './use-theme';

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'sm' | 'default' | 'lg' | 'icon';

const VARIANTS: Record<ButtonVariant, { bg: ColorToken | null; fg: ColorToken; border?: ColorToken }> = {
  default: { bg: 'primary', fg: 'primary-foreground' },
  secondary: { bg: 'secondary', fg: 'secondary-foreground' },
  outline: { bg: 'background', fg: 'foreground', border: 'input' },
  ghost: { bg: null, fg: 'foreground' },
  destructive: { bg: 'destructive', fg: 'destructive-foreground' },
  link: { bg: null, fg: 'foreground' },
};

const SIZES: Record<ButtonSize, ViewStyle> = {
  sm: { minHeight: TOUCH, paddingHorizontal: space[3], gap: space[1.5] },
  default: { minHeight: TOUCH, paddingHorizontal: space[4], gap: space[2] },
  lg: { minHeight: 48, paddingHorizontal: space[6], gap: space[2] },
  icon: { width: TOUCH, height: TOUCH },
};

type Props = {
  /** Always required: the visible text, or the accessible name of an icon-only button. */
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  /** A symbol shown instead of an icon on an icon-size button, e.g. "+" named "더하기". */
  glyph?: string;
  disabled?: boolean;
  /**
   * Disabled but still focusable (aria-disabled only), for a button that turns off under the
   * keyboard focus, like a stepper's + at its maximum: a truly disabled one would drop focus.
   */
  inert?: boolean;
  /** For buttons that show/hide a region. */
  expanded?: boolean;
  /** For toggle buttons (aria-pressed). */
  pressed?: boolean;
  /** Extra context for screen readers, e.g. which row this button acts on. */
  hint?: string;
  style?: StyleProp<ViewStyle>;
  /** For moving focus back here, e.g. when an inline form it opened closes. */
  ref?: Ref<ComponentRef<typeof Pressable>>;
  /** Web only: what this button controls (aria-controls). */
  controls?: string;
  /**
   * Web only: render a real <a href> that the browser follows itself (e.g. a mailto: link that
   * looks like a button). Native still calls onPress, which opens the URL and handles failure.
   */
  href?: string;
  /** For press-and-hold (the stepper's repeat). */
  onPressIn?: () => void;
  onPressOut?: () => void;
};

/** shadcn Button. Renders a real <button> on web; at least 44×44pt everywhere. */
export function Button({
  label,
  onPress,
  variant = 'default',
  size = 'default',
  icon,
  glyph,
  disabled,
  inert,
  expanded,
  pressed,
  hint,
  style,
  ref,
  controls,
  href,
  onPressIn,
  onPressOut,
}: Props) {
  const colors = useColors();
  const v = VARIANTS[variant];
  const iconOnly = size === 'icon';
  const anchor = Platform.OS === 'web' && href ? ({ href } as object) : null;
  const own = useRef<ComponentRef<typeof Pressable> | null>(null);
  const setRef = useCallback(
    (node: ComponentRef<typeof Pressable> | null) => {
      own.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  // react-native-web's Pressable writes aria-disabled from its own `disabled` prop only, so an
  // inert button gets the attribute here.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || inert === undefined) return;
    const el = own.current as unknown as HTMLElement | null;
    if (inert) el?.setAttribute('aria-disabled', 'true');
    else if (!disabled) el?.removeAttribute('aria-disabled');
  }, [inert, disabled]);
  return (
    <Pressable
      ref={setRef}
      role={anchor ? 'link' : 'button'}
      {...anchor}
      aria-label={iconOnly ? label : undefined}
      aria-controls={controls}
      aria-disabled={disabled || inert}
      aria-expanded={expanded}
      aria-pressed={pressed}
      accessibilityHint={hint}
      disabled={disabled}
      onPress={anchor || inert ? undefined : onPress}
      onPressIn={inert ? undefined : onPressIn}
      onPressOut={onPressOut}
      style={({ pressed: down }) => [
        styles.base,
        SIZES[size],
        {
          backgroundColor: v.bg ? colors[v.bg] : 'transparent',
          borderColor: v.border ? colors[v.border] : 'transparent',
          opacity: disabled || inert ? 0.5 : down ? 0.8 : 1,
        },
        style,
      ]}>
      {icon ? <Icon as={icon} tone={v.fg} size={iconOnly ? 20 : 16} /> : null}
      {glyph ? (
        <Text size="xl" weight="medium" tone={v.fg} aria-hidden>
          {glyph}
        </Text>
      ) : null}
      {iconOnly ? null : (
        <Text
          size="sm"
          weight="medium"
          tone={v.fg}
          lineBreakStrategyIOS={KEEP_WORDS.lineBreakStrategyIOS}
          style={[variant === 'link' && styles.underline, KEEP_WORDS.style]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
  },
  underline: { textDecorationLine: 'underline' },
});
