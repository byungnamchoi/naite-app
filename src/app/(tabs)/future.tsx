import { Info } from 'lucide-react-native';
import { useState } from 'react';

import { ProjectionChart } from '@/features/charts/projection-chart';
import { AssumptionsCard } from '@/features/future/assumptions-card';
import { ProjectionTable } from '@/features/future/projection-table';
import { useProjection } from '@/features/future/use-projection';
import { YearLookupCard } from '@/features/future/year-lookup-card';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';
import { TextLink } from '@/ui/link';
import { Screen } from '@/ui/screen';

const DEFAULT_LOOKUP_YEARS = 10;

export default function FutureScreen() {
  const projection = useProjection();
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const { scenarios } = projection;
  const rows = scenarios.base;
  const [picked, setPicked] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  // The picked year, if still in range; otherwise ten years out (or the last year).
  const year = picked !== null && rows.some((r) => r.year === picked) ? picked : rows[Math.min(rows.length - 1, DEFAULT_LOOKUP_YEARS)].year;

  return (
    <Screen title={ko.future.title}>
      <Alert
        icon={Info}
        description={ko.future.disclaimer}
        action={<TextLink href="/legal/investing" label={ko.future.disclaimerLink} />}
      />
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
          <CardTitle>{ko.future.chart}</CardTitle>
        </CardHeader>
        <CardContent>
          <ProjectionChart scenarios={scenarios} selectedYear={year} onSelectYear={setPicked} hidden={hidden} />
          {showTable ? <ProjectionTable scenarios={scenarios} selectedYear={year} /> : null}
        </CardContent>
      </Card>
      <YearLookupCard scenarios={scenarios} year={year} onYear={setPicked} />
      <AssumptionsCard projection={projection} />
    </Screen>
  );
}
