import { StyleSheet, View } from 'react-native';

import type { ProjectionRow, Scenario } from '@/domain/projection';
import { formatWonKorean, MASK } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { ExplainButton } from '@/features/glossary/explain-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';
import { Money } from '@/ui/money';
import { Stepper } from '@/ui/stepper';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

/** "몇 년도에 얼마?": pick a year, read the expected total, what went in, and what it grew by. */
export function YearLookupCard({
  scenarios,
  year,
  onYear,
}: {
  scenarios: Record<Scenario, ProjectionRow[]>;
  year: number;
  onYear: (y: number) => void;
}) {
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const rows = scenarios.base;
  const i = Math.max(
    0,
    rows.findIndex((r) => r.year === year),
  );
  const row = rows[i];
  const range = hidden ? MASK : ko.future.range(formatWonKorean(scenarios.low[i].totalKRW), formatWonKorean(scenarios.high[i].totalKRW));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{ko.future.lookup}</CardTitle>
      </CardHeader>
      <CardContent style={styles.content}>
        <Stepper
          label={ko.future.lookupYear}
          value={row.year}
          field={{ kind: 'year', min: rows[0].year, max: rows[rows.length - 1].year, step: 1, bigStep: 5 }}
          unit={ko.stepper.unit.yearEnd}
          format={ko.future.lookupYearValue}
          onChange={onYear}
        />
        <View style={styles.result} aria-live="polite">
          <Text tone="muted-foreground">{ko.future.total}</Text>
          <Money value={row.totalKRW} korean size="3xl" weight="semibold" tight fit />
          <View style={styles.range}>
            <Text size="xs" tone="muted-foreground" style={styles.rangeText}>
              {range}
            </Text>
            <ExplainButton term="range" />
          </View>
        </View>
        <View style={styles.split}>
          <View style={styles.cell}>
            <Text tone="muted-foreground">{ko.future.principal}</Text>
            <Money value={row.principalKRW} korean size="lg" weight="semibold" />
          </View>
          <View style={styles.cell}>
            <Text tone="muted-foreground">{ko.future.gains}</Text>
            <Money value={row.gainsKRW} korean size="lg" weight="semibold" />
          </View>
        </View>
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space[4] },
  result: { gap: space[1] },
  range: { flexDirection: 'row', alignItems: 'center', gap: space[0.5], marginVertical: -space[3] },
  rangeText: { flexShrink: 1 },
  split: { flexDirection: 'row', gap: space[4] },
  cell: { flex: 1, gap: space[0.5] },
});
