import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MonthGroup } from '@/domain/calendar';
import type { MonthKey } from '@/domain/types';
import { formatDate, formatMonth } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Card } from '@/ui/card';
import { Disclosure } from '@/ui/disclosure';
import { Heading } from '@/ui/heading';
import { List, ListItem } from '@/ui/list';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { EntryRow } from './entry-row';
import { dayTotalSummary, totalsSummary } from './ledger-view-model';

/**
 * One month of 기록: a heading that is a disclosure button with the month's totals in it
 * (visible folded or open), then the days, newest first, each with its own total. A folded
 * month renders no rows at all.
 */
export const MonthSection = memo(function MonthSection({
  group,
  open,
  onToggle,
  filtering,
  hidden,
}: {
  group: MonthGroup;
  open: boolean;
  onToggle: (month: MonthKey) => void;
  filtering: boolean;
  hidden: boolean;
}) {
  const colors = useColors();
  const summary = totalsSummary(group.totals, { hidden });
  return (
    <Card style={styles.card}>
      <Disclosure
        title={formatMonth(group.month)}
        summary={filtering ? `${ko.ledger.filtered} · ${summary}` : summary}
        open={open}
        onToggle={() => onToggle(group.month)}
        headingLevel={2}>
        {group.days.map((d) => (
          <View key={d.date} style={styles.day}>
            <View style={[styles.dayHeader, { borderBottomColor: colors.border }]}>
              <Heading level={3} size="sm">
                {formatDate(d.date)}
              </Heading>
              <Text size="xs" tone="muted-foreground" style={styles.dayTotal}>
                {dayTotalSummary(d.totals, { hidden })}
              </Text>
            </View>
            <List label={formatDate(d.date)}>
              {d.entries.map((e, i) => (
                <ListItem key={e.id} divider={i < d.entries.length - 1} style={styles.item}>
                  <EntryRow entry={e} />
                </ListItem>
              ))}
            </List>
          </View>
        ))}
      </Disclosure>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { paddingVertical: space[1], paddingHorizontal: space[4], gap: 0 },
  day: { gap: space[1] },
  dayHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[2],
    paddingBottom: space[1],
    borderBottomWidth: 1,
  },
  dayTotal: { flexShrink: 1, textAlign: 'right' },
  item: { paddingVertical: 0 },
});
