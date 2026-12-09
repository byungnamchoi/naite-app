import { router } from 'expo-router';
import { CalendarClock, ChartPie, Plus } from 'lucide-react-native';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { ExplainButton } from '@/features/glossary/explain-button';
import { HoldingRow } from '@/features/invest/holding-row';
import { PriceStatus } from '@/features/invest/price-status';
import { PlanRow } from '@/features/plans/plan-row';
import { usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { refreshQuotes, usePriceStatus } from '@/store/prices';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/card';
import { Delta } from '@/ui/delta';
import { Empty } from '@/ui/empty';
import { List, ListItem } from '@/ui/list';
import { Money } from '@/ui/money';
import { Screen } from '@/ui/screen';
import { StatCard, StatLine } from '@/ui/stat-card';
import { space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

export default function InvestScreen() {
  const colors = useColors();
  const instruments = useLedger((s) => s.instruments);
  const plans = useLedger((s) => s.plans);
  const loading = usePriceStatus((s) => s.status.state === 'loading');
  const { valuation, fx } = usePortfolio();

  const positions = new Map(valuation.positions.map((p) => [p.symbol, p]));
  // Held instruments by value, then the ones not held yet.
  const rows = [
    ...valuation.positions.map((p) => instruments[p.symbol]).filter((i) => i !== undefined),
    ...Object.values(instruments).filter((i) => !positions.has(i.symbol)),
  ];

  return (
    <Screen
      title={ko.invest.title}
      refreshControl={
        CAN.fetchQuotes ? (
          <RefreshControl refreshing={loading} onRefresh={() => void refreshQuotes()} tintColor={colors['muted-foreground']} />
        ) : undefined
      }>
      {valuation.costKRW > 0 ? (
        <View style={styles.stats}>
          <View style={styles.stat}>
            <StatCard
              label={ko.invest.value}
              value={<Money value={valuation.valueKRW} size="2xl" weight="semibold" tight fit />}
              footer={
                <StatLine label={ko.invest.pnl} explain={<ExplainButton term="unrealized" />}>
                  <Delta amount={valuation.unrealizedKRW} pct={valuation.returnPct} />
                </StatLine>
              }
            />
          </View>
          <View style={styles.stat}>
            <StatCard
              label={ko.invest.realized}
              explain={<ExplainButton term="realized" />}
              value={<Money value={valuation.realizedKRW} sign size="2xl" weight="semibold" tight fit />}
            />
          </View>
        </View>
      ) : null}

      <Card>
        <CardHeader
          action={
            <Button label={ko.invest.addInstrument} icon={Plus} size="sm" variant="outline" onPress={() => router.push('/instrument')} />
          }>
          <CardTitle>{ko.invest.holdings}</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length > 0 ? <PriceStatus fx={fx} positions={valuation.positions} /> : null}
          {rows.length === 0 ? (
            <Empty
              icon={ChartPie}
              title={ko.invest.holdings}
              description={ko.invest.empty[CAN.fetchQuotes ? 'fetch' : 'manual']}
              level={3}
            />
          ) : (
            <List label={ko.invest.holdings}>
              {rows.map((inst, i) => (
                <ListItem key={inst.symbol} divider={i < rows.length - 1}>
                  <HoldingRow instrument={inst} position={positions.get(inst.symbol) ?? null} />
                </ListItem>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          action={<Button label={ko.invest.addPlan} icon={Plus} size="sm" variant="outline" onPress={() => router.push('/plan')} />}>
          <CardTitle>{ko.invest.plans}</CardTitle>
          <CardDescription>{ko.invest.plansHint}</CardDescription>
        </CardHeader>
        <CardContent>
          {plans.length === 0 ? (
            <Empty icon={CalendarClock} title={ko.invest.plansEmpty} level={3} />
          ) : (
            <List label={ko.invest.plans}>
              {[...plans]
                .sort((a, b) => a.dayOfMonth - b.dayOfMonth)
                .map((p, i) => (
                  <ListItem key={p.id} divider={i < plans.length - 1} style={styles.item}>
                    <PlanRow plan={p} instruments={instruments} />
                  </ListItem>
                ))}
            </List>
          )}
        </CardContent>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space[4] },
  stat: { flexGrow: 1, flexBasis: 240 },
  item: { paddingVertical: 0 },
});
