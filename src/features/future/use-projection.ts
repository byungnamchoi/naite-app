import { useMemo } from 'react';

import { monthOf } from '@/domain/dates';
import { monthlyInvestFromPlans } from '@/domain/plans';
import { projectScenarios } from '@/domain/projection';
import { today, usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';

/** The projection for the saved assumptions, starting from today's net worth or investments. */
export function useProjection() {
  const settings = useLedger((s) => s.settings.projection);
  const plans = useLedger((s) => s.plans);
  const { netWorth, valuation } = usePortfolio();

  const fromPlans = monthlyInvestFromPlans(plans);
  const monthly = settings.monthlyContributionKRW ?? fromPlans;
  const startKRW = Math.max(0, settings.base === 'netWorth' ? netWorth : valuation.valueKRW);
  const from = monthOf(today());

  const scenarios = useMemo(
    () =>
      projectScenarios({
        startKRW,
        monthlyContributionKRW: monthly,
        annualReturnPct: settings.annualReturnPct,
        years: settings.years,
        from,
      }),
    [startKRW, monthly, settings.annualReturnPct, settings.years, from],
  );
  return { settings, scenarios, monthly, fromPlans, startKRW, isCustomMonthly: settings.monthlyContributionKRW !== null };
}
