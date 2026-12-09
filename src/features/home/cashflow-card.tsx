import { useState } from 'react';

import type { MonthFlow } from '@/domain/cashflow';
import { CashflowChart } from '@/features/charts/cashflow-chart';
import { CashflowTable } from '@/features/charts/cashflow-table';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';

/** Six months of cash flow, with the same numbers one tap away as a table. */
export function CashflowCard({ flows }: { flows: MonthFlow[] }) {
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const [showTable, setShowTable] = useState(false);
  return (
    <Card>
      <CardHeader
        action={
          <Button
            label={showTable ? ko.common.hideTable : ko.common.showTable}
            size="sm"
            variant="ghost"
            expanded={showTable}
            onPress={() => setShowTable((v) => !v)}
          />
        }>
        <CardTitle>{ko.home.flowTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <CashflowChart flows={flows} hidden={hidden} />
        {showTable ? <CashflowTable flows={flows} /> : null}
      </CardContent>
    </Card>
  );
}
