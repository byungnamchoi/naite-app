import { StyleSheet, View } from 'react-native';

import { addDays } from '@/domain/dates';
import type { ISODate } from '@/domain/types';
import { ko } from '@/strings/ko';

import { Button } from './button';
import { space } from './tokens';

/** 오늘 / 어제 shortcuts under a date field; the one matching the value shows as pressed. */
export function DateQuickPicks({
  value,
  today,
  min,
  max,
  onChange,
}: {
  value: ISODate;
  today: ISODate;
  min?: ISODate;
  max?: ISODate;
  onChange: (date: ISODate) => void;
}) {
  const picks = [
    { label: ko.common.today, date: today },
    { label: ko.dateField.yesterday, date: addDays(today, -1) },
  ];
  return (
    <View role="group" aria-label={ko.dateField.quickPicks} style={styles.row}>
      {picks.map((p) => (
        <Button
          key={p.label}
          label={p.label}
          size="sm"
          variant={value === p.date ? 'secondary' : 'outline'}
          pressed={value === p.date}
          disabled={(max !== undefined && p.date > max) || (min !== undefined && p.date < min)}
          onPress={() => onChange(p.date)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space[2] } });
