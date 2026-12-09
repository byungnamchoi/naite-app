import { StyleSheet, View } from 'react-native';

import type { MonthFlow } from '@/domain/cashflow';
import { formatMonth } from '@/lib/format';
import { ko } from '@/strings/ko';
import { ExplainButton } from '@/features/glossary/explain-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/card';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

/** This month at a glance: income, expense, net investing, and what is left. */
export function MonthFlowCard({ flow }: { flow: MonthFlow }) {
  const figures = [
    { label: ko.home.income, value: flow.incomeTotal },
    { label: ko.home.expense, value: flow.expense },
    { label: ko.home.invested, value: flow.invested },
    { label: ko.home.leftover, value: flow.leftover, explain: 'leftover' as const },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{ko.home.thisMonth}</CardTitle>
        <CardDescription>{formatMonth(flow.month)}</CardDescription>
      </CardHeader>
      <CardContent>
        <View style={styles.grid}>
          {figures.map((f) => (
            <View key={f.label} style={styles.cell}>
              {'explain' in f && f.explain ? (
                <View style={styles.label}>
                  <Text tone="muted-foreground">{f.label}</Text>
                  <ExplainButton term={f.explain} />
                </View>
              ) : (
                <Text tone="muted-foreground">{f.label}</Text>
              )}
              <Money value={f.value} size="lg" weight="semibold" tight />
            </View>
          ))}
        </View>
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[4] },
  cell: { flexBasis: '50%', flexGrow: 1, gap: space[0.5] },
  label: { flexDirection: 'row', alignItems: 'center', gap: space[0.5], marginVertical: -space[3] },
});
