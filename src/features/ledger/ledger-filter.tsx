import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CATEGORY_KINDS, ENTRY_KINDS } from '@/domain/categories';
import { monthOf } from '@/domain/dates';
import type { FilterChip, LedgerFilter, Period, PeriodType, Totals } from '@/domain/filter';
import { EMPTY_FILTER, filterChips, removeChip, toggle } from '@/domain/filter';
import type { Taxonomy } from '@/domain/taxonomy';
import type { ISODate } from '@/domain/types';
import { formatDate } from '@/lib/format';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { DateField } from '@/ui/date-field';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { Tabs } from '@/ui/tabs';
import { Text } from '@/ui/text';
import { Toggle } from '@/ui/toggle';
import { ToggleGroup } from '@/ui/toggle-group';
import { radius, space, TOUCH } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { totalsSummary } from './ledger-view-model';

export type LedgerView = 'list' | 'calendar';

/** 목록/달력's width at the default text size. */
const VIEWS_WIDTH = 128;
const PERIODS = ['all', 'thisMonth', 'lastMonth', 'thisYear', 'custom'] as const satisfies readonly ('all' | PeriodType)[];

/** How many conditions are set, for the 필터 button (search text counts on its own button). */
export const filterCount = (f: LedgerFilter) => filterChips(f).filter((c) => c.facet !== 'text').length;
export const isFiltering = (f: LedgerFilter) => filterChips(f).length > 0;

/**
 * The one compact line under the title: 목록/달력, 검색, 필터, and 간략히 in the list.
 * Search and filter open their panels below (disclosure buttons); it wraps at large text.
 */
export function LedgerToolbar({
  view,
  onView,
  searchOpen,
  onSearch,
  filterOpen,
  onFilter,
  count,
  brief,
  onBrief,
  ids,
}: {
  view: LedgerView;
  onView: (v: LedgerView) => void;
  searchOpen: boolean;
  onSearch: () => void;
  filterOpen: boolean;
  onFilter: () => void;
  count: number;
  brief: boolean;
  onBrief: () => void;
  ids: { search: string; filter: string };
}) {
  // 목록/달력 grows with the text size so its labels stay on one line.
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.toolbar}>
      <View style={[styles.views, { width: Math.round(VIEWS_WIDTH * Math.max(fontScale, 1)) }]}>
        <Tabs
          label={ko.ledger.view}
          options={(['list', 'calendar'] as const).map((k) => ({ key: k, label: ko.ledger.views[k] }))}
          value={view}
          onChange={onView}
        />
      </View>
      <Button
        label={ko.ledger.search}
        icon={Search}
        size="icon"
        variant={searchOpen ? 'secondary' : 'ghost'}
        expanded={searchOpen}
        controls={ids.search}
        onPress={onSearch}
      />
      <Button
        label={count > 0 ? ko.ledger.filterCount(count) : ko.ledger.filter}
        icon={SlidersHorizontal}
        size="sm"
        variant={count > 0 || filterOpen ? 'secondary' : 'ghost'}
        expanded={filterOpen}
        controls={ids.filter}
        onPress={onFilter}
      />
      {view === 'list' ? (
        <View style={styles.end}>
          <Toggle label={ko.ledger.brief} pressed={brief} onPressedChange={onBrief} />
        </View>
      ) : null}
    </View>
  );
}

/** The search box, opened from the toolbar. */
export function SearchBox({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  return (
    <Field
      label={ko.ledger.searchLabel}
      value={value}
      onChangeText={onChange}
      placeholder={ko.ledger.searchPlaceholder}
      autoFocus
      returnKeyType="search"
      autoCorrect={false}
      maxLength={40}
    />
  );
}

const startOfMonth = (d: ISODate) => `${monthOf(d)}-01` as ISODate;

function periodOf(type: (typeof PERIODS)[number], current: Period | null, today: ISODate): Period | null {
  switch (type) {
    case 'all':
      return null;
    case 'custom':
      return current?.type === 'custom' ? current : { type: 'custom', from: startOfMonth(today), to: today };
    default:
      return { type };
  }
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Label>{label}</Label>
      <View role="group" aria-label={label} style={styles.wrap}>
        {children}
      </View>
    </View>
  );
}

/** Kinds, period, categories and tags. Within a group any match counts; across groups all must. */
export function FilterPanel({
  filter,
  onChange,
  onClose,
  today,
  found,
}: {
  filter: LedgerFilter;
  onChange: (f: LedgerFilter) => void;
  onClose: () => void;
  today: ISODate;
  /** How many entries match, shown on the close button so the result is in view while choosing. */
  found: number | null;
}) {
  const colors = useColors();
  const tax = useTaxonomy();
  const p = filter.period;
  return (
    <View style={[styles.panel, { borderColor: colors.border }]}>
      <Group label={ko.ledger.kinds}>
        {ENTRY_KINDS.map((k) => (
          <Toggle
            key={k}
            label={ko.entryKind[k]}
            pressed={filter.kinds.includes(k)}
            onPressedChange={() => onChange({ ...filter, kinds: toggle(filter.kinds, k) })}
          />
        ))}
      </Group>
      <View style={styles.group}>
        <Label>{ko.ledger.period}</Label>
        <ToggleGroup
          label={ko.ledger.period}
          options={PERIODS.map((k) => ({ key: k, label: k === 'all' ? ko.ledger.allPeriods : ko.ledger.periods[k] }))}
          value={p ? p.type : 'all'}
          onChange={(k) => onChange({ ...filter, period: periodOf(k, p, today) })}
          wrap
        />
        {p?.type === 'custom' ? (
          <View style={styles.group}>
            <DateField
              label={ko.ledger.from}
              value={p.from}
              today={today}
              max={p.to}
              onChange={(from) => onChange({ ...filter, period: { ...p, from } })}
            />
            <DateField
              label={ko.ledger.to}
              value={p.to}
              today={today}
              min={p.from}
              onChange={(to) => onChange({ ...filter, period: { ...p, to } })}
            />
          </View>
        ) : null}
      </View>
      {CATEGORY_KINDS.map((kind) => (
        <Group key={kind} label={kind === 'expense' ? ko.manage.expense : ko.manage.income}>
          {tax.categories(kind).map((c) => (
            <Toggle
              key={c.id}
              label={c.hidden ? `${c.name} (${ko.manage.hidden})` : c.name}
              pressed={filter.categoryIds.includes(c.id)}
              onPressedChange={() => onChange({ ...filter, categoryIds: toggle(filter.categoryIds, c.id) })}
            />
          ))}
        </Group>
      ))}
      <Group label={ko.ledger.tags}>
        {tax.tags.length === 0 ? <Text tone="muted-foreground">{ko.ledger.noTags}</Text> : null}
        {tax.tags.map((t) => (
          <Toggle
            key={t.id}
            label={t.name}
            color={t.color}
            pressed={filter.tagIds.includes(t.id)}
            onPressedChange={() => onChange({ ...filter, tagIds: toggle(filter.tagIds, t.id) })}
          />
        ))}
      </Group>
      <View style={styles.actions}>
        <Button label={ko.ledger.clearAll} variant="outline" onPress={() => onChange({ ...EMPTY_FILTER, text: filter.text })} />
        <Button
          label={found === null ? ko.ledger.closeFilter : ko.ledger.showResults(found)}
          variant={found === null ? 'ghost' : 'default'}
          onPress={onClose}
        />
      </View>
    </View>
  );
}

export function chipLabel(c: FilterChip, f: LedgerFilter, tax: Taxonomy): string {
  switch (c.facet) {
    case 'text':
      return ko.ledger.searchChip(f.text.trim());
    case 'period':
      return f.period?.type === 'custom'
        ? ko.ledger.customChip(formatDate(f.period.from), formatDate(f.period.to))
        : ko.ledger.periods[f.period?.type ?? 'thisMonth'];
    case 'kind':
      return ko.entryKind[c.value];
    case 'category':
      return tax.categoryName(c.value);
    case 'tag':
      return `#${tax.tag(c.value)?.name ?? ''}`;
  }
}

/** What is being searched for, each removable, then how many entries match and their totals. */
export function FilterResult({ filter, onChange, totals }: { filter: LedgerFilter; onChange: (f: LedgerFilter) => void; totals: Totals }) {
  const colors = useColors();
  const tax = useTaxonomy();
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const chips = filterChips(filter);
  return (
    <View style={styles.group}>
      <View style={styles.wrap}>
        {chips.map((c) => {
          const label = chipLabel(c, filter, tax);
          return (
            <Pressable
              key={`${c.facet}-${'value' in c ? c.value : ''}`}
              role="button"
              aria-label={ko.ledger.removeChip(label)}
              onPress={() => onChange(removeChip(filter, c))}
              style={({ pressed }) => [styles.chip, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }]}>
              <Text size="sm" weight="medium" tone="secondary-foreground">
                {label}
              </Text>
              <X size={16} color={colors['secondary-foreground']} aria-hidden />
            </Pressable>
          );
        })}
        <Button label={ko.ledger.clearAll} variant="link" size="sm" onPress={() => onChange(EMPTY_FILTER)} />
      </View>
      <View role="status" aria-live="polite">
        <Text weight="semibold">{ko.ledger.resultTitle(totals.count)}</Text>
        <Text size="xs" tone="muted-foreground">
          {totalsSummary(totals, { hidden })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1] },
  views: { maxWidth: '100%' },
  end: { marginLeft: 'auto' },
  panel: { gap: space[4], padding: space[4], borderWidth: 1, borderRadius: radius.lg },
  group: { gap: space[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingLeft: space[3],
    paddingRight: space[2],
    borderRadius: radius.full,
  },
});
