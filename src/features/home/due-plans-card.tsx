import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import type { DuePlan } from '@/domain/plans';
import { draftFromPlan } from '@/domain/plans';
import { formatDate } from '@/lib/format';
import { planTitle } from '@/features/plans/plan-title';
import { today, useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';
import { List, ListItem } from '@/ui/list';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

/**
 * This month's unrecorded plans. Income and expense record in one tap; an
 * invest plan opens the trade form, priced now, to confirm the quantity.
 */
export function DuePlansCard({ due }: { due: DuePlan[] }) {
  const instruments = useLedger((s) => s.instruments);
  const addEntry = useLedger((s) => s.addEntry);
  const tax = useTaxonomy();
  const [status, setStatus] = useState<string | null>(null);

  const record = (d: DuePlan) => {
    if (d.plan.template.kind === 'invest') {
      router.push({ pathname: '/entry', params: { planId: d.plan.id } });
      return;
    }
    const draft = draftFromPlan(d.plan, d.month, today(), null);
    if (!draft) return;
    addEntry(draft);
    const message = ko.home.recorded(planTitle(d.plan, instruments, tax));
    setStatus(message);
    AccessibilityInfo.announceForAccessibility(message);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{ko.home.due}</CardTitle>
      </CardHeader>
      <CardContent>
        {due.length === 0 ? <Text tone="muted-foreground">{ko.home.dueEmpty}</Text> : null}
        <List label={ko.home.due}>
          {due.map((d, i) => {
            const title = planTitle(d.plan, instruments, tax);
            const day = formatDate(d.scheduledDate);
            return (
              <ListItem key={d.plan.id} divider={i < due.length - 1} style={styles.item}>
                <View style={styles.text}>
                  <Text weight="medium" numberOfLines={2}>
                    {title}
                  </Text>
                  <Text size="xs" tone="muted-foreground">
                    {ko.planKind[d.plan.template.kind]} · {d.isDue ? ko.home.dueOverdue(day) : ko.home.dueDay(day)}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Money value={d.plan.template.amountKRW} weight="medium" />
                  <Button
                    label={d.plan.template.kind === 'invest' ? ko.home.recordInvest : ko.common.record}
                    hint={title}
                    size="sm"
                    variant={d.isDue ? 'default' : 'outline'}
                    onPress={() => record(d)}
                  />
                </View>
              </ListItem>
            );
          })}
        </List>
        {status ? <Alert description={status} live="polite" /> : null}
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  // With large text the amount and button wrap under the name instead of squeezing it.
  item: { flexWrap: 'wrap' },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 120, gap: space[0.5] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginLeft: 'auto' },
});
