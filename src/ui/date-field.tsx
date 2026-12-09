import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { useEffect, useId, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';

import { dateParts, toISODate } from '@/domain/dates';
import type { ISODate } from '@/domain/types';
import { formatFullDate } from '@/lib/format';
import { ko } from '@/strings/ko';

import type { DateFieldProps } from './date-field.types';
import { DateQuickPicks } from './date-quick-picks';
import { Icon } from './icon';
import { Label } from './label';
import { Text } from './text';
import { radius, space, TOUCH } from './tokens';
import { useTheme } from './use-theme';

/** Noon local time, so no time zone shift can move the picked day. */
const toDate = (d: ISODate) => {
  const { year, month, day } = dateParts(d);
  return new Date(year, month - 1, day, 12);
};

/**
 * Native date field: a button showing "2026년 12월 8일 (화)" that opens the
 * system picker (an inline calendar on iOS, the dialog on Android), plus
 * 오늘/어제 shortcuts. Never free text, so the value is always a real date.
 */
export function DateField({ label, value, onChange, today, max, min, description, error }: DateFieldProps) {
  const { colors, scheme } = useTheme();
  const id = useId();
  const [open, setOpen] = useState(false);
  const shown = formatFullDate(value);

  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const pick = (d: ISODate) => {
    onChange(d);
    setOpen(false);
  };
  const press = () => {
    // The calendar opens below the field; a keyboard left up from the amount would cover it.
    Keyboard.dismiss();
    if (Platform.OS !== 'android') return setOpen((o) => !o);
    DateTimePickerAndroid.open({
      value: toDate(value),
      mode: 'date',
      maximumDate: max && toDate(max),
      minimumDate: min && toDate(min),
      onValueChange: (_event, date) => pick(toISODate(date)),
    });
  };

  return (
    <View style={styles.field}>
      <Label nativeID={`${id}-label`}>{label}</Label>
      <Pressable
        role="button"
        accessibilityLabel={`${label}, ${shown}`}
        accessibilityHint={[open ? ko.dateField.close : ko.dateField.hint, description, error].filter(Boolean).join(' ')}
        aria-expanded={Platform.OS === 'ios' ? open : undefined}
        onPress={press}
        style={({ pressed }) => [
          styles.box,
          {
            borderColor: error ? colors.destructive : open ? colors.ring : colors.input,
            backgroundColor: pressed ? colors.accent : colors.background,
          },
        ]}>
        <Text size="base" tabular style={styles.value}>
          {shown}
        </Text>
        <Icon as={CalendarDays} size={18} tone="muted-foreground" />
      </Pressable>
      {open && Platform.OS === 'ios' ? (
        <View style={[styles.calendar, { borderColor: colors.border }]}>
          <DateTimePicker
            value={toDate(value)}
            mode="date"
            display="inline"
            locale="ko-KR"
            maximumDate={max && toDate(max)}
            minimumDate={min && toDate(min)}
            themeVariant={scheme}
            accentColor={colors.primary}
            onValueChange={(_event, date) => pick(toISODate(date))}
          />
        </View>
      ) : null}
      <DateQuickPicks value={value} today={today} min={min} max={max} onChange={pick} />
      {description ? (
        <Text size="xs" tone="muted-foreground">
          {description}
        </Text>
      ) : null}
      {error ? (
        <Text role="alert" size="xs" tone="destructive" weight="medium">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    gap: space[2],
  },
  value: { flex: 1 },
  calendar: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
});
