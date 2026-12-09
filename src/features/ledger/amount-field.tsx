import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { OPERATORS } from '@/domain/amount-expr';
import { formatWon, formatWonReading } from '@/lib/format';
import { numberText } from '@/lib/number-field';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { space } from '@/ui/tokens';

import { previewAmount } from './entry-form-model';

/** "= 19,000원 (1만 9,000원)" while a sum is typed; "125만원" under a large plain amount. */
function helperText(text: string): { shown: string; spoken: string } | null {
  const r = previewAmount(text);
  if ('error' in r || r.value === 0) return null;
  const reading = r.value >= 1e4 ? formatWonReading(r.value) : null;
  if (r.isExpression) {
    const won = formatWon(r.value);
    return { shown: `${ko.entryForm.result(won)}${reading ? ` (${reading})` : ''}`, spoken: ko.entryForm.resultSpoken(won) };
  }
  return reading ? { shown: reading, spoken: reading } : null;
}

/**
 * The amount field with a small calculator: + − × ÷ and = appear under it while it
 * has focus, and the running result (or the amount read in 만 units) is shown below
 * it, tied to the input and read out politely.
 */
export function AmountField({
  value,
  onChange,
  error,
  autoFocus,
  inputRef,
}: {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  autoFocus?: boolean;
  inputRef?: React.RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const ownRef = useRef<ComponentRef<typeof TextInput>>(null);
  const ref = inputRef ?? ownRef;
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const helper = helperText(value);
  const isSum = /[+−×÷]/.test(value);

  // Native screen readers do not follow web live regions: say the result once typing pauses.
  useEffect(() => {
    if (Platform.OS === 'web' || !helper || !isSum) return;
    const t = setTimeout(() => AccessibilityInfo.announceForAccessibility(helper.spoken), 900);
    return () => clearTimeout(t);
  }, [helper?.spoken, isSum]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping a key blurs the input on web; keep the row up long enough for the press to land.
  const keepRow = () => clearTimeout(blurTimer.current);
  const press = (next: string) => {
    keepRow();
    onChange(next);
    ref.current?.focus();
  };
  const result = previewAmount(value);

  return (
    <View style={styles.wrap}>
      <Field
        ref={ref}
        label={ko.entryForm.amount}
        value={value}
        onChangeText={onChange}
        format="expression"
        suffix={ko.common.won}
        size="lg"
        error={error}
        autoFocus={autoFocus}
        placeholder="0"
        description={helper?.shown}
        descriptionLive
        onFocus={() => {
          keepRow();
          setFocused(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setFocused(false), 250);
        }}
      />
      {focused ? (
        <View role="toolbar" aria-label={ko.entryForm.operators} style={styles.row}>
          {OPERATORS.map((op) => (
            <Button
              key={op}
              label={ko.entryForm.operator[op]}
              glyph={op}
              variant="secondary"
              size="icon"
              // A second operator replaces the first; nothing to operate on yet does nothing.
              onPress={() => press(/[+−×÷]$/.test(value) ? value.slice(0, -1) + op : value ? value + op : value)}
              style={styles.key}
            />
          ))}
          <Button
            label={ko.entryForm.equals}
            glyph="="
            variant="secondary"
            size="icon"
            onPress={() => press('value' in result && result.value > 0 ? numberText(result.value, 'amount') : value)}
            style={styles.key}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  row: { flexDirection: 'row', gap: space[2] },
  key: { flex: 1 },
});
