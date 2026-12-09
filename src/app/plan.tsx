import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { PlanSheet } from '@/features/plans/plan-sheet';
import { useLedger } from '@/store/ledger';

export default function PlanRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const plans = useLedger((s) => s.plans);
  // Looked up once, so deleting the plan does not swap the sheet into "new" mode while it closes.
  const [existing] = useState(() => (id ? (plans.find((p) => p.id === id) ?? null) : null));
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/invest')), []);
  return <PlanSheet existing={existing} close={close} />;
}
