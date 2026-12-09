import type { ProjectionRow, Scenario } from '@/domain/projection';
import { ko } from '@/strings/ko';
import { Money } from '@/ui/money';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';
import { Text } from '@/ui/text';

/** The chart's numbers, one row per year. The selected year is highlighted. */
export function ProjectionTable({ scenarios, selectedYear }: { scenarios: Record<Scenario, ProjectionRow[]>; selectedYear: number }) {
  return (
    <Table caption={ko.future.table}>
      <TableHeader>
        <TableRow>
          <TableHead flex={0.8}>{ko.future.tableYear}</TableHead>
          <TableHead align="right">{ko.scenario.low}</TableHead>
          <TableHead align="right">{ko.scenario.base}</TableHead>
          <TableHead align="right">{ko.scenario.high}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {scenarios.base.map((r, i) => (
          <TableRow key={r.year} highlighted={r.year === selectedYear}>
            <TableCell flex={0.8}>
              <Text tabular>{r.year}</Text>
            </TableCell>
            <TableCell align="right">
              <Money value={scenarios.low[i].totalKRW} korean tone="muted-foreground" size="xs" />
            </TableCell>
            <TableCell align="right">
              <Money value={r.totalKRW} korean weight="medium" size="xs" />
            </TableCell>
            <TableCell align="right">
              <Money value={scenarios.high[i].totalKRW} korean tone="muted-foreground" size="xs" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
