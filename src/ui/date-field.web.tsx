import type { CSSProperties } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { parseISODate } from '@/domain/dates';
import type { ISODate } from '@/domain/types';
import { formatFullDate } from '@/lib/format';

import type { DateFieldProps } from './date-field.types';
import { DateQuickPicks } from './date-quick-picks';
import { Label } from './label';
import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
import { useTheme } from './use-theme';

/**
 * Web date field: a real <input type="date"> (the browser's own picker and
 * keyboard handling), named by the label, described by the full Korean date,
 * hint and error, plus 오늘/어제 shortcuts.
 */
export function DateField({ label, value, onChange, today, max, min, description, error }: DateFieldProps) {
  const { colors, scheme } = useTheme();
  const id = useId();
  const [focused, setFocused] = useState(false);
  // What was last typed, and the value it was typed over. While that value stands and the text is
  // not a whole date (a cleared segment, a half-typed year), the field is marked incomplete.
  const [typed, setTyped] = useState<{ text: string; over: ISODate } | null>(null);
  const incomplete = typed !== null && typed.over === value && parseISODate(typed.text) === null;
  const input = useRef<HTMLInputElement>(null);

  // The browser owns the text while someone types, so a half-typed segment is never reset under
  // them (a controlled value would be). Only a new value from outside, like 오늘/어제, is written in.
  useEffect(() => {
    if (input.current && input.current.value !== value) input.current.value = value;
  }, [value]);
  const ids = { label: `${id}-label`, full: `${id}-full`, desc: `${id}-desc`, err: `${id}-err` };
  const describedBy = [ids.full, description && ids.desc, error && ids.err].filter(Boolean).join(' ');

  const box: CSSProperties = {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: TOUCH,
    padding: `0 ${space[3]}px`,
    borderRadius: radius.md,
    border: `1px solid ${error || incomplete ? colors.destructive : focused ? colors.ring : colors.input}`,
    backgroundColor: colors.background,
    color: colors.foreground,
    colorScheme: scheme,
    font: 'inherit',
    fontSize: 16,
    fontVariantNumeric: 'tabular-nums',
  };

  return (
    <View style={styles.field}>
      <Label nativeID={ids.label}>{label}</Label>
      <input
        type="date"
        aria-labelledby={ids.label}
        aria-describedby={describedBy}
        aria-invalid={error || incomplete ? true : undefined}
        required
        ref={input}
        defaultValue={value}
        max={max}
        min={min}
        onChange={(e) => {
          // Until the text is a whole date the field keeps the last real one, shown in full below.
          const text = e.currentTarget.value;
          setTyped({ text, over: value });
          const date = parseISODate(text);
          if (date) onChange(date);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={box}
      />
      <Text nativeID={ids.full} size="xs" tone="muted-foreground">
        {formatFullDate(value)}
      </Text>
      <DateQuickPicks value={value} today={today} min={min} max={max} onChange={onChange} />
      {description ? (
        <Text nativeID={ids.desc} size="xs" tone="muted-foreground">
          {description}
        </Text>
      ) : null}
      {error ? (
        <Text nativeID={ids.err} role="alert" size="xs" tone="destructive" weight="medium">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: space[2] } });
