import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import type { Instrument, RecurringPlan } from '@/domain/types';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Badge } from '@/ui/badge';
import { Money, moneyText } from '@/ui/money';
import { Text } from '@/ui/text';
import { space, TOUCH } from '@/ui/tokens';

import { planTitle } from './plan-title';

/** A recurring plan. The row is a button that opens the plan sheet. */
export function PlanRow({ plan, instruments }: { plan: RecurringPlan; instruments: Record<string, Instrument> }) {
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const title = planTitle(plan, instruments, useTaxonomy());
  const day = ko.invest.planDay(plan.dayOfMonth);
  const kind = ko.planKind[plan.template.kind];
  // Native reads this label; web names the row from its content, which says the same in the
  // same order, so the name is exactly the visible text (label in name).
  const spoken = [title, plan.active ? null : ko.invest.paused, `${kind} · ${day}`, moneyText(plan.template.amountKRW, hidden).label]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      role="button"
      aria-label={Platform.OS === 'web' ? undefined : spoken}
      accessibilityHint={ko.common.edit}
      onPress={() => router.push({ pathname: '/plan', params: { id: plan.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <Text weight="medium" numberOfLines={1} style={styles.shrink}>
            {title}
          </Text>
          {plan.active ? null : <Badge label={ko.invest.paused} variant="outline" />}
        </View>
        <Text size="xs" tone="muted-foreground">
          {kind} · {day}
        </Text>
      </View>
      <Money value={plan.template.amountKRW} weight="medium" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: TOUCH, paddingVertical: space[2] },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: space[0.5] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  shrink: { flexShrink: 1 },
});
