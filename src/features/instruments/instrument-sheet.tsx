import { Keyboard, Search } from 'lucide-react-native';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import type { Instrument, Quote } from '@/domain/types';
import type { Resolved } from '@/services/instruments/search';
import { listingInfo } from '@/services/instruments/search';
import { quoteClient } from '@/services/prices/clients';
import { useLedger } from '@/store/ledger';
import { completePick } from '@/store/instrument-pick';
import { primeQuote } from '@/store/prices';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Badge } from '@/ui/badge';
import { Button } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { Field } from '@/ui/field';
import { List, ListItem } from '@/ui/list';
import { Section } from '@/ui/section';
import { Sheet, SHEET_ACTION } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { DirectSymbolForm } from './direct-symbol-form';
import { ManualInstrumentForm } from './manual-instrument-form';
import { useInstrumentSearch } from './use-instrument-search';

const manualQuote = (i: Instrument, price: number): Quote => ({
  symbol: i.symbol,
  price,
  currency: i.currency,
  asOf: new Date().toISOString(),
  source: 'manual',
});

type Mode =
  | { at: 'search' }
  | { at: 'direct' }
  | { at: 'manual'; failure: Extract<Resolved, { ok: false }> }
  /** A build that fetches nothing: name, code, currency and kind typed in. */
  | { at: 'new' };

/**
 * Search the bundled listings (and the remote search, if the build has one), or add one directly. With `pick` (a
 * request from a trade or plan form), choosing a result adds it if needed, hands it back to
 * that form and closes, so the form never has to be left.
 */
export function InstrumentSheet({ close, pick }: { close: () => void; pick?: string }) {
  const instruments = useLedger((s) => s.instruments);
  const addInstrument = useLedger((s) => s.addInstrument);
  const setQuotes = useLedger((s) => s.setQuotes);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>({ at: 'search' });
  const { results, remoteState, isPopular } = useInstrumentSearch(query);
  const [status, setStatus] = useState<string | null>(null);

  const add = (i: Instrument) => {
    addInstrument(i);
    void primeQuote(i.symbol);
    const message = ko.instrumentForm.addedMessage(i.name);
    setStatus(message);
    AccessibilityInfo.announceForAccessibility(message);
  };
  /** Pick mode: the chosen instrument goes back to the form, added first when it is new. */
  const choose = (i: Instrument, quote?: Quote | null) => {
    if (!instruments[i.symbol]) addInstrument(i);
    if (quote) setQuotes([quote]);
    else if (!useLedger.getState().quotes[i.symbol]) void primeQuote(i.symbol);
    if (pick) completePick(pick, i.symbol);
    close();
  };

  // Without a quote source nothing can confirm a code, so 직접 입력 asks for everything.
  const toDirect = () => setMode(quoteClient ? { at: 'direct' } : { at: 'new' });
  const directLabel = CAN.fetchQuotes ? 'fetch' : 'manual';
  const onManualAdd = (i: Instrument, price: number | null) => {
    if (pick) return choose(i, price !== null ? manualQuote(i, price) : null);
    // A symbol already in the list keeps the name and kind the user gave it.
    if (!instruments[i.symbol]) addInstrument(i);
    if (price !== null) setQuotes([manualQuote(i, price)]);
    close();
  };

  const body = (() => {
    switch (mode.at) {
      case 'new':
        return <ManualInstrumentForm initialCode={query} onAdd={onManualAdd} />;
      case 'manual':
        return (
          <ManualInstrumentForm
            failure={{ symbol: mode.failure.symbol, known: mode.failure.known, reason: ko.priceError[mode.failure.reason] }}
            onAdd={onManualAdd}
          />
        );
      case 'direct':
        return quoteClient ? (
          <DirectSymbolForm
            client={quoteClient}
            initial={query}
            onBack={() => setMode({ at: 'search' })}
            onConfirmed={(i, quote) => {
              if (pick) return choose(i, quote);
              addInstrument(i);
              setQuotes([quote]);
              close();
            }}
            onUnconfirmed={(failure) => setMode({ at: 'manual', failure })}
          />
        ) : null;
      case 'search':
        return (
          <>
            <Field
              label={ko.instrumentForm.search}
              value={query}
              onChangeText={setQuery}
              placeholder={ko.instrumentForm.searchPlaceholder(CAN)}
              description={ko.instrumentForm.searchHint(CAN)}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              returnKeyType="search"
              maxLength={30}
            />
            {status ? <Alert description={status} live="polite" /> : null}
            <Section
              title={isPopular ? ko.instrumentForm.popular : ko.instrumentForm.resultsCount(results.length)}
              level={2}
              action={
                remoteState.state === 'loading' ? (
                  <Text size="xs" tone="muted-foreground" aria-live="polite">
                    {ko.instrumentForm.searching}
                  </Text>
                ) : null
              }>
              {remoteState.state === 'failed' ? (
                <Text size="xs" tone="muted-foreground">
                  {ko.instrumentForm.remoteFailed}
                </Text>
              ) : null}
              {results.length === 0 ? (
                remoteState.state === 'loading' ? null : (
                  <Empty
                    icon={Search}
                    title={ko.instrumentForm.noResultsTitle(query.trim())}
                    description={ko.instrumentForm.noResultsHint(CAN)}
                    level={3}>
                    <Button label={ko.instrumentForm.direct[directLabel]} icon={Keyboard} onPress={toDirect} />
                  </Empty>
                )
              ) : (
                <>
                  <List label={ko.instrumentForm.results}>
                    {results.map((r, i, list) => (
                      <ListItem key={r.symbol} divider={i < list.length - 1}>
                        <View style={styles.text}>
                          <Text weight="medium" numberOfLines={2}>
                            {r.name}
                          </Text>
                          <View style={styles.meta}>
                            <Badge label={ko.market[r.currency]} variant="outline" />
                            <Text size="xs" tone="muted-foreground">
                              {r.symbol} · {ko.instrumentKind[r.kind]}
                            </Text>
                          </View>
                        </View>
                        {pick ? (
                          <Button label={ko.instrumentForm.pick} hint={r.name} size="sm" variant="outline" onPress={() => choose(r)} />
                        ) : instruments[r.symbol] ? (
                          <Badge label={ko.instrumentForm.added} variant="secondary" />
                        ) : (
                          <Button label={ko.common.add} hint={r.name} size="sm" variant="outline" onPress={() => add(r)} />
                        )}
                      </ListItem>
                    ))}
                  </List>
                  <Button label={ko.instrumentForm.directMore[directLabel]} variant="ghost" icon={Keyboard} onPress={toDirect} />
                </>
              )}
              {listingInfo ? (
                <Text size="xs" tone="muted-foreground">
                  {ko.instrumentForm.listingDate(listingInfo.generatedAt)}
                </Text>
              ) : null}
            </Section>
          </>
        );
    }
  })();

  return (
    <Sheet
      title={pick ? ko.instrumentForm.pickTitle : ko.instrumentForm.title}
      description={pick ? ko.instrumentForm.pickHint : undefined}
      onClose={close}
      footer={
        <Button
          label={pick ? ko.common.cancel : ko.common.done}
          variant={pick ? 'outline' : 'default'}
          onPress={close}
          style={SHEET_ACTION}
        />
      }>
      {body}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, gap: space[1] },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[1.5] },
});
