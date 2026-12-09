import type { ComponentRef } from 'react';
import { useId, useRef } from 'react';
import type { KeyDownEvent } from 'react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';

import { Label } from './label';
import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
import { useColors } from './use-theme';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEB = Platform.OS === 'web';
const KEY_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 7, ArrowLeft: -1, ArrowUp: -7 };

/**
 * Day-of-month picker for monthly plans: 1–31 as a radio group laid out like
 * a calendar. On web it is one tab stop; arrow keys, Home and End move the choice.
 */
export function DayOfMonthField({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: number;
  onChange: (day: number) => void;
  description?: string;
}) {
  const colors = useColors();
  const id = useId();
  const days = useRef<(ComponentRef<typeof Pressable> | null)[]>([]);

  const choose = (day: number) => {
    const d = Math.min(31, Math.max(1, day));
    onChange(d);
    days.current[d - 1]?.focus();
  };
  const onKeyDown = (e: KeyDownEvent) => {
    const { key } = e.nativeEvent;
    const step = KEY_STEPS[key];
    const next = step !== undefined ? value + step : key === 'Home' ? 1 : key === 'End' ? 31 : null;
    if (next === null) return;
    e.preventDefault();
    choose(next);
  };

  return (
    <View style={styles.field}>
      <Label nativeID={`${id}-label`}>{label}</Label>
      <View
        role="radiogroup"
        aria-labelledby={WEB ? `${id}-label` : undefined}
        accessibilityLabel={WEB ? undefined : label}
        style={styles.grid}
        onKeyDown={WEB ? onKeyDown : undefined}>
        {DAYS.map((d) => {
          const checked = d === value;
          return (
            <Pressable
              key={d}
              ref={(el) => {
                days.current[d - 1] = el;
              }}
              role="radio"
              aria-checked={checked}
              aria-label={ko.planForm.dayValue(d)}
              tabIndex={WEB ? (checked ? 0 : -1) : undefined}
              onPress={() => onChange(d)}
              style={[
                styles.day,
                { backgroundColor: checked ? colors.primary : colors.background, borderColor: checked ? colors.primary : colors.input },
              ]}>
              <Text weight="medium" tabular tone={checked ? 'primary-foreground' : 'foreground'}>
                {d}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {description ? (
        <Text size="xs" tone="muted-foreground">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
  // A minimum, not a fixed size, so large text grows the cell instead of clipping the number.
  day: {
    minWidth: TOUCH,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
