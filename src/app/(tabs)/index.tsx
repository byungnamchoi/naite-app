import { router } from 'expo-router';
import { Eye, EyeOff, Settings } from 'lucide-react-native';
import { useMemo } from 'react';

import { emptyMonthFlow, monthlyCashflow } from '@/domain/cashflow';
import { monthOf, monthsEnding } from '@/domain/dates';
import { visibleStep } from '@/domain/onboarding';
import { duePlans } from '@/domain/plans';
import { AllocationCard } from '@/features/home/allocation-card';
import { CashflowCard } from '@/features/home/cashflow-card';
import { FxCard } from '@/features/fx/fx-card';
import { DuePlansCard } from '@/features/home/due-plans-card';
import { MonthFlowCard } from '@/features/home/month-flow-card';
import { NetWorthCard } from '@/features/home/net-worth-card';
import { GuideCard } from '@/features/home/guide-card';
import { PriceReminder } from '@/features/invest/price-reminder';
import { useAutoRefresh } from '@/features/prices/use-auto-refresh';
import { today, usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ledgerHasData, useGuide } from '@/store/onboarding';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Screen } from '@/ui/screen';

export default function HomeScreen() {
  useAutoRefresh();
  const entries = useLedger((s) => s.entries);
  const plans = useLedger((s) => s.plans);
  const hasData = useLedger(ledgerHasData);
  const guiding = useGuide((s) => visibleStep(s.step, hasData) !== 'done');
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const updateSettings = useLedger((s) => s.updateSettings);
  const { valuation } = usePortfolio();

  const now = today();
  const { flows, thisMonth } = useMemo(() => {
    const byMonth = monthlyCashflow(entries);
    const months = monthsEnding(monthOf(now), 6).map((m) => byMonth.get(m) ?? emptyMonthFlow(m));
    return { flows: months, thisMonth: months[months.length - 1] };
  }, [entries, now]);
  const due = useMemo(() => duePlans(plans, entries, now), [plans, entries, now]);

  return (
    <Screen
      title={ko.home.title}
      actions={
        <>
          <Button
            label={ko.home.hideAmounts}
            size="icon"
            variant="ghost"
            icon={hidden ? EyeOff : Eye}
            pressed={hidden}
            onPress={() => updateSettings({ hideAmounts: !hidden })}
          />
          <Button label={ko.common.settings} size="icon" variant="ghost" icon={Settings} onPress={() => router.push('/settings')} />
        </>
      }>
      {guiding ? <GuideCard /> : null}
      {/* While the guide is at its start there is nothing to sum yet; after that the numbers show, even all 0. */}
      {guiding && !hasData ? (
        <FxCard />
      ) : (
        <>
          <NetWorthCard />
          <PriceReminder positions={valuation.positions} />
          {plans.length > 0 ? <DuePlansCard due={due} /> : null}
          <MonthFlowCard flow={thisMonth} />
          <FxCard />
          <CashflowCard flows={flows} />
          {valuation.valueKRW > 0 ? <AllocationCard valuation={valuation} /> : null}
        </>
      )}
    </Screen>
  );
}
