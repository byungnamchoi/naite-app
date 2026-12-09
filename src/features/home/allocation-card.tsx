import type { Valuation } from '@/domain/portfolio';
import { AllocationChart } from '@/features/charts/allocation-chart';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';

export function AllocationCard({ valuation }: { valuation: Valuation }) {
  const instruments = useLedger((s) => s.instruments);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{ko.home.allocation}</CardTitle>
      </CardHeader>
      <CardContent>
        <AllocationChart valuation={valuation} instruments={instruments} />
      </CardContent>
    </Card>
  );
}
