import { router } from 'expo-router';
import { ArrowLeftRight, PencilLine, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import type { Instrument, TradeEntry } from '@/domain/types';
import { ExplainButton } from '@/features/glossary/explain-button';
import { formatDate, formatPrice, formatQuantity, formatQuoteWhen } from '@/lib/format';
import { usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Delta } from '@/ui/delta';
import { List, ListItem } from '@/ui/list';
import { Money } from '@/ui/money';
import { Section } from '@/ui/section';
import { Sheet } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { useStacked } from '@/ui/use-stacked';

const RECENT = 5;

function Figure({ label, children, explain }: { label: string; children: ReactNode; explain?: ReactNode }) {
  return (
    <View style={styles.figure}>
      <View style={explain ? styles.figureLabel : null}>
        <Text tone="muted-foreground">{label}</Text>
        {explain}
      </View>
      {children}
    </View>
  );
}

/** One instrument: what is held and what it is worth, what to do with it, and its latest trades. */
export function HoldingSheet({ instrument, close }: { instrument: Instrument; close: () => void }) {
  const { valuation, holdings } = usePortfolio();
  const stacked = useStacked();
  const quote = useLedger((s) => s.quotes[instrument.symbol]);
  const entries = useLedger((s) => s.entries);
  const removeInstrument = useLedger((s) => s.removeInstrument);
  const inPlan = useLedger((s) => s.plans.some((p) => p.template.kind === 'invest' && p.template.symbol === instrument.symbol));
  const position = valuation.positions.find((p) => p.symbol === instrument.symbol) ?? null;
  const realized = holdings.find((h) => h.symbol === instrument.symbol)?.realizedKRW ?? 0;
  const trades = useMemo(
    () =>
      entries
        .filter((e): e is TradeEntry => e.kind === 'trade' && e.symbol === instrument.symbol)
        .map((e, i) => ({ e, i }))
        .sort((a, b) => (a.e.date === b.e.date ? b.i - a.i : a.e.date < b.e.date ? 1 : -1))
        .map(({ e }) => e),
    [entries, instrument.symbol],
  );
  // Removing is safe only when nothing points at the instrument.
  const removable = trades.length === 0 && !inPlan;

  const remove = async () => {
    if (!(await confirmAsync(ko.invest.removeConfirm(instrument.name), ko.common.delete))) return;
    removeInstrument(instrument.symbol);
    AccessibilityInfo.announceForAccessibility(ko.invest.removeDone(instrument.name));
    close();
  };

  return (
    <Sheet
      title={instrument.name}
      description={`${ko.market[instrument.currency]} · ${ko.instrumentKind[instrument.kind]} · ${instrument.symbol}`}
      onClose={close}>
      <Section title={ko.holding.summary} level={2}>
        {position ? (
          <View style={[styles.grid, stacked && styles.column]}>
            <Figure label={ko.holding.value} explain={<ExplainButton term="unrealized" />}>
              <Money value={position.valueKRW} size="xl" weight="semibold" tight fit />
              <Delta amount={position.unrealizedKRW} pct={position.returnPct} words />
            </Figure>
            <Figure label={ko.holding.quantity}>
              <Text size="lg" weight="semibold" tabular>
                {formatQuantity(position.quantity)}
              </Text>
            </Figure>
            <Figure label={ko.holding.avgCost} explain={<ExplainButton term="avgCost" />}>
              <Text size="lg" weight="semibold" tabular>
                {formatPrice(position.avgCostNative, position.currency)}
              </Text>
            </Figure>
          </View>
        ) : (
          <Text tone="muted-foreground">{ko.invest.notHeld}</Text>
        )}
        <Figure label={ko.holding.price}>
          <Text weight="medium" tabular>
            {quote ? formatPrice(quote.price, quote.currency) : ko.invest.noPrice}
          </Text>
          {quote ? (
            <Text size="xs" tone="muted-foreground">
              {ko.invest.priceMeta(ko.quoteSource[quote.source], formatQuoteWhen(quote))}
            </Text>
          ) : null}
        </Figure>
        {realized !== 0 ? (
          <Figure label={ko.holding.realized} explain={<ExplainButton term="realized" />}>
            <Money value={realized} sign weight="semibold" />
          </Figure>
        ) : null}
      </Section>

      <Section title={ko.holding.actions} level={2}>
        <View style={styles.actions}>
          <Button
            label={ko.invest.trade}
            icon={ArrowLeftRight}
            onPress={() => router.push({ pathname: '/entry', params: { kind: 'trade', symbol: instrument.symbol } })}
            style={styles.grow}
          />
          <Button
            label={ko.invest.setPrice}
            icon={PencilLine}
            variant="outline"
            onPress={() => router.push({ pathname: '/quote', params: { symbol: instrument.symbol } })}
            style={styles.grow}
          />
        </View>
      </Section>

      <Section title={ko.holding.trades} level={2}>
        {trades.length === 0 ? (
          <Text tone="muted-foreground">{ko.holding.tradesEmpty}</Text>
        ) : (
          <List label={ko.holding.trades}>
            {trades.slice(0, RECENT).map((t, i, list) => (
              <ListItem key={t.id} divider={i < list.length - 1}>
                <View style={styles.trade}>
                  <Text weight="medium">
                    {ko.holding.tradeLine(ko.tradeSide[t.side], formatQuantity(t.quantity), formatPrice(t.price, t.currency))}
                  </Text>
                  <Text size="xs" tone="muted-foreground">
                    {formatDate(t.date)}
                  </Text>
                </View>
              </ListItem>
            ))}
          </List>
        )}
        {trades.length > RECENT ? (
          <Text size="xs" tone="muted-foreground">
            {ko.holding.tradesMore(RECENT)}
          </Text>
        ) : null}
      </Section>

      <Section title={ko.holding.removeSection} level={2}>
        {removable ? (
          <Button label={ko.invest.remove} icon={Trash2} variant="outline" onPress={() => void remove()} />
        ) : (
          <Text size="sm" tone="muted-foreground">
            {ko.invest.removeBlocked}
          </Text>
        )}
      </Section>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[4], columnGap: space[4] },
  figure: { flexGrow: 1, flexBasis: 140, gap: space[1] },
  // At accessibility text sizes each figure takes the full width.
  column: { flexDirection: 'column' },
  figureLabel: { flexDirection: 'row', alignItems: 'center', gap: space[0.5], marginVertical: -space[3] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  grow: { flexGrow: 1, flexBasis: 140 },
  trade: { flex: 1, gap: space[0.5] },
});
