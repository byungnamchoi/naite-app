import { StyleSheet, View } from 'react-native';

import { LIMITS } from '@/domain/validate';
import type { ProjectionBase } from '@/domain/types';
import { formatNumber, formatWon, formatWonKorean } from '@/lib/format';
import type { NumberField } from '@/lib/number-field';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';
import { Label } from '@/ui/label';
import { Stepper } from '@/ui/stepper';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

import type { useProjection } from './use-projection';

const RETURN: NumberField = { kind: 'percent', ...LIMITS.annualReturnPct, step: 0.5, bigStep: 5 };
const MONTHLY: NumberField = {
  kind: 'won',
  min: LIMITS.monthlyContributionKRW.min,
  max: LIMITS.monthlyContributionKRW.max,
  step: 50_000,
  bigStep: 500_000,
};
const YEARS: NumberField = { kind: 'integer', min: LIMITS.years.min, max: LIMITS.years.max, step: 1, bigStep: 5 };
const percent = (v: number) => `${formatNumber(v, Number.isInteger(v) ? 0 : 1)}${ko.stepper.unit.percent}`;
const BASES: readonly ProjectionBase[] = ['netWorth', 'investments'];

/** Return, monthly contribution, horizon and starting amount: each a tap to step or a value to type. */
export function AssumptionsCard({ projection }: { projection: ReturnType<typeof useProjection> }) {
  const update = useLedger((s) => s.updateProjection);
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const { settings, monthly, fromPlans, isCustomMonthly } = projection;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{ko.future.assumptions}</CardTitle>
      </CardHeader>
      <CardContent style={styles.content}>
        <Stepper
          label={ko.future.returnPct}
          value={settings.annualReturnPct}
          field={RETURN}
          unit={ko.stepper.unit.percent}
          format={percent}
          onChange={(v) => update({ annualReturnPct: v })}
        />
        <View style={styles.block}>
          <Stepper
            label={ko.future.monthly}
            value={monthly}
            field={MONTHLY}
            unit={ko.stepper.unit.won}
            format={formatWonKorean}
            masked={hidden}
            description={isCustomMonthly ? ko.future.monthlyCustom : ko.future.monthlyFromPlans}
            onChange={(v) => update({ monthlyContributionKRW: v })}
          />
          {isCustomMonthly ? (
            <Button
              label={ko.future.resetMonthly}
              hint={hidden ? undefined : formatWon(fromPlans)}
              size="sm"
              variant="link"
              onPress={() => update({ monthlyContributionKRW: null })}
              style={styles.end}
            />
          ) : null}
        </View>
        <Stepper
          label={ko.future.years}
          value={settings.years}
          field={YEARS}
          unit={ko.stepper.unit.years}
          format={ko.future.yearsValue}
          onChange={(v) => update({ years: v })}
        />
        <View style={styles.block}>
          <Label>{ko.future.base}</Label>
          <ToggleGroup
            label={ko.future.base}
            options={BASES.map((b) => ({ key: b, label: b === 'netWorth' ? ko.future.baseNetWorth : ko.future.baseInvestments }))}
            value={settings.base}
            onChange={(b) => update({ base: b })}
          />
        </View>
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space[4] },
  block: { gap: space[2] },
  end: { alignSelf: 'flex-end' },
});
