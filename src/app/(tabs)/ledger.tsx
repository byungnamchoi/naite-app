import { NotebookPen, SearchX } from 'lucide-react-native';
import { useId, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { groupByMonthAndDay } from '@/domain/calendar';
import { monthOf } from '@/domain/dates';
import type { LedgerFilter } from '@/domain/filter';
import { EMPTY_FILTER, filterEntries, totals } from '@/domain/filter';
import type { MonthKey } from '@/domain/types';
import type { LedgerView } from '@/features/ledger/ledger-filter';
import { FilterPanel, FilterResult, filterCount, isFiltering, LedgerToolbar, SearchBox } from '@/features/ledger/ledger-filter';
import { LedgerCalendar } from '@/features/ledger/ledger-calendar';
import { isBrief, isMonthOpen, toggledPref } from '@/features/ledger/ledger-view-model';
import { MonthSection } from '@/features/ledger/month-section';
import { today, useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { ListScreen } from '@/ui/screen';
import { space } from '@/ui/tokens';

export default function LedgerScreen() {
  const entries = useLedger((s) => s.entries);
  const instruments = useLedger((s) => s.instruments);
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const pref = useLedger((s) => s.settings.ledgerMonths);
  const updateSettings = useLedger((s) => s.updateSettings);
  const tax = useTaxonomy();
  const now = today();
  const ids = { search: useId(), filter: useId() };

  const [view, setView] = useState<LedgerView>('list');
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  // Months opened or closed by hand, for this session only.
  const [overrides, setOverrides] = useState<ReadonlyMap<MonthKey, boolean>>(new Map());
  const [calendarMonth, setCalendarMonth] = useState(monthOf(now));
  const [selectedDay, setSelectedDay] = useState(now);

  const filtering = isFiltering(filter);
  const shown = useMemo(
    () => (filtering ? filterEntries(entries, filter, { taxonomy: tax, instruments, today: now }) : entries),
    [entries, filter, filtering, tax, instruments, now],
  );
  const groups = useMemo(() => groupByMonthAndDay(shown), [shown]);
  const found = useMemo(() => totals(shown), [shown]);

  const toggleMonth = (month: MonthKey) =>
    setOverrides((o) => {
      const open = isMonthOpen(month, { pref, overrides: o, filtering, current: monthOf(now) });
      return new Map(o).set(month, !open);
    });
  const toggleBrief = () => {
    updateSettings({ ledgerMonths: toggledPref(pref) });
    setOverrides(new Map());
  };
  const monthsView = { pref, overrides, filtering, current: monthOf(now) };

  const header = (
    <>
      {/* One block, so closed panels add no empty space between the toolbar and the list. */}
      <View>
        <LedgerToolbar
          view={view}
          onView={setView}
          searchOpen={searchOpen}
          onSearch={() => {
            // Closing the box also clears what it searched for, so nothing filters out of sight.
            if (searchOpen) setFilter((f) => ({ ...f, text: '' }));
            setSearchOpen((o) => !o);
          }}
          filterOpen={filterOpen}
          onFilter={() => setFilterOpen((o) => !o)}
          count={filterCount(filter)}
          brief={isBrief(pref)}
          onBrief={toggleBrief}
          ids={ids}
        />
        <View nativeID={ids.search}>
          {searchOpen ? (
            <View style={styles.below}>
              <SearchBox value={filter.text} onChange={(text) => setFilter((f) => ({ ...f, text }))} />
            </View>
          ) : null}
        </View>
        <View nativeID={ids.filter}>
          {filterOpen ? (
            <View style={styles.below}>
              <FilterPanel
                filter={filter}
                onChange={setFilter}
                onClose={() => setFilterOpen(false)}
                today={now}
                found={filtering ? shown.length : null}
              />
            </View>
          ) : null}
        </View>
        {filtering ? (
          <View style={styles.below}>
            <FilterResult filter={filter} onChange={setFilter} totals={found} />
          </View>
        ) : null}
      </View>

      {entries.length === 0 ? <Empty icon={NotebookPen} title={ko.ledger.emptyTitle} description={ko.ledger.empty} /> : null}
      {entries.length > 0 && filtering && shown.length === 0 ? (
        <Empty icon={SearchX} title={ko.ledger.noResultsTitle} description={ko.ledger.noResults}>
          <Button label={ko.ledger.clearAll} variant="outline" onPress={() => setFilter(EMPTY_FILTER)} />
        </Empty>
      ) : null}

      {view === 'calendar' && entries.length > 0 ? (
        <LedgerCalendar
          entries={shown}
          month={calendarMonth}
          onMonth={setCalendarMonth}
          selected={selectedDay}
          onSelect={setSelectedDay}
          today={now}
        />
      ) : null}
    </>
  );

  // Months are the list's items: only those near the screen are mounted, and a folded
  // month mounts no rows, so 자세히 over years of entries stays quick.
  return (
    <ListScreen
      title={ko.ledger.title}
      header={header}
      data={view === 'list' ? groups : []}
      keyExtractor={(g) => g.month}
      extraData={[overrides, pref, filtering, hidden]}
      renderItem={({ item }) => (
        <MonthSection
          group={item}
          open={isMonthOpen(item.month, monthsView)}
          onToggle={toggleMonth}
          filtering={filtering}
          hidden={hidden}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  below: { marginTop: space[3] },
});
