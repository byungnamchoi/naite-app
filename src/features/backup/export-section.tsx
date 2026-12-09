import { FileSpreadsheet, FileText } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { dateParts, isoDate } from '@/domain/dates';
import type { ISODate } from '@/domain/types';
import { today } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { DateField } from '@/ui/date-field';
import { Section } from '@/ui/section';
import { Separator } from '@/ui/separator';
import { Stepper } from '@/ui/stepper';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';

import type { CsvPeriod, Exported } from './actions';
import { confirmOwner, exportHoldingsCsv, exportLedgerCsv, exportReport } from './actions';
import type { Status } from './status';
import { StatusLine } from './status';

const t = ko.backup.export;
const PERIODS = ['all', 'year', 'custom'] as const;
const SPANS = ['month', 'year'] as const;

/** 내보내기: CSV for spreadsheets and a PDF report. Both leave the app unencrypted, so each asks first. */
export function ExportSection({ busy, setBusy }: { busy: boolean; setBusy: (b: boolean) => void }) {
  const now = today();
  const thisYear = dateParts(now).year;
  const firstYear = useLedger((s) => s.entries.reduce((y, e) => Math.min(y, dateParts(e.date).year), thisYear));

  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('all');
  const [from, setFrom] = useState<ISODate>(() => isoDate(thisYear, 1, 1));
  const [to, setTo] = useState<ISODate>(now);
  const [span, setSpan] = useState<(typeof SPANS)[number]>('month');
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState(dateParts(now).month);
  const [status, setStatus] = useState<Status | null>(null);

  const send = async (task: () => Promise<Exported | 'empty'>, empty: string) => {
    setStatus(null);
    if (!(await confirmAsync(ko.backup.unprotected, ko.backup.unprotectedConfirm))) return;
    if (!(await confirmOwner())) return setStatus({ tone: 'error', text: ko.backup.authFailed });
    setBusy(true);
    const out = await task().catch((): Exported => ({ result: 'failed', name: '' }));
    setBusy(false);
    if (out === 'empty') return setStatus({ tone: 'error', text: empty });
    if (out.result === 'failed') return setStatus({ tone: 'error', text: ko.backup.shareFailed });
    setStatus({ tone: 'done', text: out.result === 'downloaded' ? ko.backup.downloaded(out.name) : ko.backup.shared });
  };

  const csvPeriod = (): CsvPeriod =>
    period === 'all' ? { kind: 'all' } : period === 'year' ? { kind: 'year', year: thisYear } : { kind: 'custom', from, to };

  return (
    <Section title={t.title} level={2}>
      <Section title={t.csv} description={t.csvHint} level={3}>
        <ToggleGroup
          label={t.period}
          options={PERIODS.map((k) => ({ key: k, label: t.periods[k] }))}
          value={period}
          onChange={setPeriod}
          wrap
        />
        {period === 'custom' ? (
          <View style={styles.dates}>
            <DateField label={t.from} value={from} today={now} max={to} onChange={setFrom} />
            <DateField label={t.to} value={to} today={now} min={from} onChange={setTo} />
          </View>
        ) : null}
        <Button
          label={t.ledger}
          icon={FileSpreadsheet}
          variant="outline"
          disabled={busy}
          onPress={() => void send(() => exportLedgerCsv(csvPeriod()), t.noEntries)}
        />
        <Button
          label={t.holdings}
          icon={FileSpreadsheet}
          variant="outline"
          disabled={busy}
          onPress={() => void send(() => exportHoldingsCsv(), t.noHoldings)}
        />
      </Section>
      <Separator />
      <Section title={t.pdf} description={t.pdfHint} level={3}>
        <ToggleGroup label={t.span} options={SPANS.map((k) => ({ key: k, label: t.spans[k] }))} value={span} onChange={setSpan} />
        <Stepper
          label={t.year}
          value={year}
          field={{ kind: 'year', min: Math.min(firstYear, thisYear), max: thisYear, step: 1, bigStep: 5 }}
          unit={ko.stepper.unit.years}
          format={ko.report.year}
          onChange={setYear}
        />
        {span === 'month' ? (
          <Stepper
            label={t.month}
            value={month}
            field={{ kind: 'integer', min: 1, max: 12, step: 1, bigStep: 3 }}
            unit={ko.common.month}
            format={t.monthValue}
            onChange={setMonth}
          />
        ) : null}
        {Platform.OS === 'web' ? (
          <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
            {t.reportWeb}
          </Text>
        ) : null}
        <Button
          label={t.report}
          icon={FileText}
          variant="outline"
          disabled={busy}
          onPress={() => void send(() => exportReport(span === 'month' ? { kind: 'month', year, month } : { kind: 'year', year }), '')}
        />
      </Section>
      <StatusLine status={status} />
    </Section>
  );
}

const styles = StyleSheet.create({ dates: { gap: space[4] } });
