import type { MonthFlow } from '@/domain/cashflow';
import { formatMonth } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Money } from '@/ui/money';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';

/** The cash-flow chart's data as a table: the text alternative for the bars. */
export function CashflowTable({ flows }: { flows: readonly MonthFlow[] }) {
  return (
    <Table caption={ko.home.flowTitle}>
      <TableHeader>
        <TableRow>
          <TableHead flex={0.7}>{ko.common.month}</TableHead>
          <TableHead align="right">{ko.home.income}</TableHead>
          <TableHead align="right">{ko.home.expense}</TableHead>
          <TableHead align="right">{ko.home.invested}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {flows.map((f) => (
          <TableRow key={f.month}>
            <TableCell flex={0.7}>{formatMonth(f.month, { withYear: false })}</TableCell>
            <TableCell align="right">
              <Money value={f.incomeTotal} size="xs" />
            </TableCell>
            <TableCell align="right">
              <Money value={f.expense} size="xs" />
            </TableCell>
            <TableCell align="right">
              <Money value={f.invested} size="xs" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
