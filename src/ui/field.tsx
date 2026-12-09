import type { ComponentRef } from 'react';
import { forwardRef, useEffect, useId, useState } from 'react';
import type { TextInputProps } from 'react-native';
import { AccessibilityInfo, Platform, StyleSheet, TextInput, View } from 'react-native';

import { formatExpression } from '@/domain/amount-expr';
import { groupedText, typedText } from '@/lib/number-field';

import { Label } from './label';
import { numberPadHasReturnKey } from './number-pad';
import { Text } from './text';
import { radius, space, text, TOUCH } from './tokens';
import { useColors } from './use-theme';
import { KEEP_WORDS } from './typography';

type Props = Omit<TextInputProps, 'style' | 'onChangeText' | 'value'> & {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  description?: string;
  /** Shown under the input and announced when it appears. */
  error?: string | null;
  suffix?: string;
  size?: 'default' | 'lg';
  /**
   * A number: typed freely while focused, digits grouped in threes on blur (src/lib/number-field.ts).
   * `expression` also keeps + − × ÷ (the amount calculator).
   */
  format?: 'amount' | 'decimal' | 'expression';
  /** Read the description out when it changes (e.g. a running result). */
  descriptionLive?: boolean;
};

/**
 * Whether the keyboard of a number field (format set) has its own return key; where it does not,
 * a form that steps through number fields shows its own 다음. Decided once, here, where the
 * number pad is chosen.
 */
export const NUMBER_PAD_RETURN_KEY = numberPadHasReturnKey(Platform.OS, Platform.Version);

/**
 * shadcn Field = Label + Input + description + error, wired together:
 * the input is named by the visible label and described by the hint and error.
 */
export const Field = forwardRef<ComponentRef<typeof TextInput>, Props>(function Field(
  { label, value, onChangeText, description, descriptionLive, error, suffix, size = 'default', format, ...input },
  ref,
) {
  const colors = useColors();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const labelId = `${id}-label`;
  const describedBy = [description && `${id}-desc`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;

  useEffect(() => {
    if (error && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const numeric = format !== undefined;
  return (
    <View style={styles.field}>
      <Label nativeID={labelId}>{label}</Label>
      <View
        style={[
          styles.box,
          {
            borderColor: error ? colors.destructive : focused ? colors.ring : colors.input,
            backgroundColor: colors.background,
          },
          focused && [styles.ring, { outlineColor: error ? colors.destructive : colors.ring }],
        ]}>
        <TextInput
          ref={ref}
          {...input}
          value={value}
          onChangeText={(t) =>
            onChangeText(format === 'expression' ? formatExpression(t, { group: false }) : format ? typedText(t, format) : t)
          }
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            const rest = format === 'expression' ? formatExpression(value) : format ? groupedText(value, format) : value;
            if (rest !== value) onChangeText(rest);
            input.onBlur?.(e);
          }}
          keyboardType={numeric ? (format === 'decimal' ? 'decimal-pad' : 'number-pad') : input.keyboardType}
          inputMode={numeric ? (format === 'decimal' ? 'decimal' : 'numeric') : input.inputMode}
          aria-labelledby={Platform.OS === 'web' ? labelId : undefined}
          accessibilityLabel={Platform.OS === 'web' ? undefined : label}
          aria-describedby={Platform.OS === 'web' ? describedBy : undefined}
          accessibilityHint={Platform.OS === 'web' ? undefined : [description, error].filter(Boolean).join(' ') || undefined}
          aria-invalid={error ? true : undefined}
          placeholderTextColor={colors['muted-foreground']}
          style={[styles.input, size === 'lg' ? styles.inputLg : text.base, { color: colors.foreground }, numeric && styles.tabular]}
        />
        {suffix ? (
          <Text size={size === 'lg' ? 'xl' : 'sm'} tone="muted-foreground" aria-hidden>
            {suffix}
          </Text>
        ) : null}
      </View>
      {/* A live description stays mounted, so a result that appears in it is read out. */}
      {description || descriptionLive ? (
        <Text
          nativeID={`${id}-desc`}
          size="xs"
          tone="muted-foreground"
          aria-live={descriptionLive ? 'polite' : undefined}
          // A live region stays mounted while empty; on native an empty Text still takes a line.
          lineBreakStrategyIOS={KEEP_WORDS.lineBreakStrategyIOS}
          style={description ? KEEP_WORDS.style : styles.empty}>
          {description ?? ''}
        </Text>
      ) : null}
      {error ? (
        <Text nativeID={`${id}-err`} role="alert" size="xs" tone="destructive" weight="medium">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: space[2] },
  empty: { height: 0 },
  ring: { outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    gap: space[2],
  },
  input: { flex: 1, minHeight: TOUCH, paddingVertical: space[2] },
  inputLg: { fontSize: 28, lineHeight: 36, fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
});
