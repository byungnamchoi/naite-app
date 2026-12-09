import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, PenLine } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import type { KeyDownEvent, Role } from 'react-native';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { CalendarKey } from '@/domain/calendar';
import { dayTotals, monthWeeks, stepDate } from '@/domain/calendar';
import { addMonths, dateParts, monthOf, weekday } from '@/domain/dates';
import type { Totals } from '@/domain/filter';
import type { Entry, ISODate, MonthKey } from '@/domain/types';
import { formatDate, formatMonth, formatWon, formatWonCompact } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Heading } from '@/ui/heading';
import { List, ListItem } from '@/ui/list';
import { Text } from '@/ui/text';
import { radius, space, TOUCH } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';
import { VisuallyHidden } from '@/ui/visually-hidden';

import { EntryRow } from './entry-row';
import { dayTotalSummary } from './ledger-view-model';

const WEB = Platform.OS === 'web';
const KEYS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
// React Native's Role list has no gridcell; react-native-web renders it as given.
const GRIDCELL = 'gridcell' as Role;

/**
 * "8, 12월 8일 화요일, 오늘, 수입 3,800,000원, 지출 12,000원, 기록 3건". It starts with the
 * number shown in the cell, so "8" said to voice control finds it.
 */
function dayLabel(date: ISODate, t: Totals | undefined, o: { today: boolean; hidden: boolean }): string {
  const { month, day } = dateParts(date);
  const parts = [
    `${day}`,
    ko.calendar.dayName(month, day, ko.calendar.weekdayNames[weekday(date)]),
    ...(o.today ? [ko.calendar.today] : []),
  ];
  if (!t) return [...parts, ko.calendar.noEntries].join(', ');
  const p = ko.ledger.parts;
  const amounts = o.hidden
    ? [ko.common.hiddenAmount]
    : [
        t.income ? `${p.income} ${formatWon(t.income)}` : null,
        t.expense ? `${p.expense} ${formatWon(t.expense)}` : null,
        t.invested ? `${p.invested} ${formatWon(t.invested)}` : null,
      ].filter((x): x is string => x !== null);
  return [...parts, ...amounts, ko.calendar.count(t.count)].join(', ');
}

/**
 * The 달력 view of 기록: a month grid with each day's 입/출/투 totals (a letter, not a color,
 * says which), and the chosen day's entries below with 이 날짜로 기록. On web it is an ARIA
 * grid with one tab stop: arrows move by day and week, Home/End to the week's ends,
 * PageUp/PageDown by month. At large text sizes cells show only whether a day has entries.
 */
export function LedgerCalendar({
  entries,
  month,
  onMonth,
  selected,
  onSelect,
  today,
}: {
  entries: readonly Entry[];
  month: MonthKey;
  onMonth: (m: MonthKey) => void;
  selected: ISODate;
  onSelect: (d: ISODate) => void;
  today: ISODate;
}) {
  const colors = useColors();
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const { fontScale } = useWindowDimensions();
  const dense = fontScale >= 1.3;
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const byDay = useMemo(() => dayTotals(entries, month), [entries, month]);
  const dayEntries = useMemo(() => [...entries].reverse().filter((e) => e.date === selected), [entries, selected]);
  const cells = useRef(new Map<ISODate, ComponentRef<typeof Pressable> | null>());
  const moveFocus = useRef(false);
  const currentMonth = monthOf(today);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    cells.current.get(selected)?.focus();
  }, [selected, month]);

  const go = (wanted: ISODate, focus: boolean) => {
    // Nothing can be recorded after today, so the keys stop there.
    const date = wanted > today ? today : wanted;
    moveFocus.current = focus;
    if (monthOf(date) !== month) onMonth(monthOf(date));
    onSelect(date);
  };
  const onKeyDown = (e: KeyDownEvent) => {
    const { key } = e.nativeEvent;
    if (!KEYS.includes(key)) return;
    e.preventDefault();
    go(stepDate(selected, key as CalendarKey), true);
  };
  const turn = (step: -1 | 1) => {
    const target = addMonths(month, step);
    const day = stepDate(selected, step < 0 ? 'PageUp' : 'PageDown');
    onMonth(target);
    onSelect(monthOf(day) === target && day <= today ? day : target === currentMonth ? today : (`${target}-01` as ISODate));
  };

  const dayTotal = byDay.get(selected);
  const label = formatMonth(month);

  return (
    <View style={styles.wrap}>
      <View style={styles.nav}>
        <Button label={ko.calendar.prev} icon={ChevronLeft} size="icon" variant="outline" onPress={() => turn(-1)} />
        <Heading level={2} size="lg" style={styles.title}>
          {label}
        </Heading>
        <Button
          label={ko.calendar.next}
          icon={ChevronRight}
          size="icon"
          variant="outline"
          disabled={month >= currentMonth}
          onPress={() => turn(1)}
        />
      </View>
      {hidden ? null : (
        <Text size="xs" tone="muted-foreground">
          {ko.calendar.legend}
        </Text>
      )}

      <View role="grid" aria-label={ko.calendar.grid(label)} onKeyDown={WEB ? onKeyDown : undefined} style={styles.grid}>
        <View role="row" style={styles.week}>
          {ko.calendar.weekdays.map((d, i) => (
            <View key={d} role="columnheader" aria-label={ko.calendar.weekdayNames[i]} style={styles.head}>
              <Text size="xs" weight="medium" tone="muted-foreground">
                {d}
              </Text>
            </View>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week.find(Boolean)} role="row" style={styles.week}>
            {week.map((date, i) => {
              if (!date) return <View key={`blank-${i}`} role={GRIDCELL} style={styles.cell} />;
              const t = byDay.get(date);
              const isSelected = date === selected;
              const isToday = date === today;
              const future = date > today;
              const label = dayLabel(date, t, { today: isToday, hidden });
              return (
                <Pressable
                  key={date}
                  ref={(el) => void cells.current.set(date, el)}
                  role={GRIDCELL}
                  aria-selected={isSelected}
                  aria-disabled={future || undefined}
                  // Web names the cell from its content (the hidden text below); native from this label.
                  aria-label={WEB ? undefined : label}
                  tabIndex={WEB ? (isSelected ? 0 : -1) : undefined}
                  disabled={future}
                  onPress={() => go(date, false)}
                  style={({ pressed }) => [
                    styles.cell,
                    styles.day,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.background,
                      borderColor: isToday ? colors.foreground : isSelected ? colors.primary : colors.border,
                      borderWidth: isToday ? 2 : 1,
                      opacity: future ? 0.4 : pressed ? 0.7 : 1,
                    },
                  ]}>
                  <VisuallyHidden>{label}</VisuallyHidden>
                  <Text
                    size="sm"
                    weight={isToday ? 'bold' : 'medium'}
                    tabular
                    tone={isSelected ? 'primary-foreground' : 'foreground'}
                    // At the largest text sizes "10" would break into two lines in a seventh of
                    // the screen; it shrinks just enough to stay on one.
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.5}
                    aria-hidden={WEB || undefined}>
                    {dateParts(date).day}
                  </Text>
                  {t && dense ? (
                    <View style={[styles.dot, { backgroundColor: isSelected ? colors['primary-foreground'] : colors.foreground }]} />
                  ) : null}
                  {t && !dense ? (
                    <View style={styles.marks} aria-hidden={WEB || undefined}>
                      {(['income', 'expense', 'invested'] as const).map((k) =>
                        t[k] ? (
                          <Text
                            key={k}
                            size="xs"
                            tabular
                            numberOfLines={1}
                            tone={isSelected ? 'primary-foreground' : k === 'income' ? 'foreground' : 'muted-foreground'}>
                            {hidden ? ko.calendar.mark[k] : `${ko.calendar.mark[k]}${formatWonCompact(t[k])}`}
                          </Text>
                        ) : null,
                      )}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.dayPanel}>
        <View>
          <Heading level={3} size="base">
            {formatDate(selected)}
          </Heading>
          {dayTotal ? (
            <Text size="xs" tone="muted-foreground">
              {dayTotalSummary(dayTotal, { hidden })} · {ko.calendar.count(dayTotal.count)}
            </Text>
          ) : null}
        </View>
        {dayEntries.length === 0 ? <Text tone="muted-foreground">{ko.calendar.dayEmpty}</Text> : null}
        {dayEntries.length > 0 ? (
          <List label={formatDate(selected)}>
            {dayEntries.map((e, i) => (
              <ListItem key={e.id} divider={i < dayEntries.length - 1} style={styles.item}>
                <EntryRow entry={e} />
              </ListItem>
            ))}
          </List>
        ) : null}
        <Button
          label={ko.calendar.recordOnDay}
          icon={PenLine}
          variant="outline"
          onPress={() => router.push({ pathname: '/entry', params: { date: selected } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  nav: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  title: { flex: 1, textAlign: 'center' },
  grid: { gap: space[1] },
  week: { flexDirection: 'row', gap: space[1] },
  head: { flex: 1, alignItems: 'center', paddingVertical: space[1] },
  cell: { flex: 1, minWidth: 0 },
  day: {
    minHeight: TOUCH + space[5],
    alignItems: 'center',
    paddingVertical: space[1],
    paddingHorizontal: 1,
    borderRadius: radius.md,
    gap: 1,
  },
  marks: { alignItems: 'center', width: '100%' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  dayPanel: { gap: space[3], paddingTop: space[2] },
  item: { paddingVertical: 0 },
});
