import { CAN } from '@/config/data-sources';
import { formatQuoteWhen } from '@/lib/format';
import { usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { ExplainButton } from '@/features/glossary/explain-button';
import { Delta } from '@/ui/delta';
import { Money } from '@/ui/money';
import { StatCard, StatLine } from '@/ui/stat-card';
import { Text } from '@/ui/text';

/** Net worth headline: cash + holdings at the latest known prices. */
export function NetWorthCard() {
  const { cash, valuation, netWorth } = usePortfolio();
  const latest = useLedger((s) =>
    Object.values(s.quotes).reduce<string | null>((acc, q) => (acc === null || q.asOf > acc ? q.asOf : acc), null),
  );
  return (
    <StatCard
      label={ko.home.netWorth}
      explain={<ExplainButton term="netWorth" />}
      value={<Money value={netWorth} size="3xl" weight="semibold" tight fit />}
      badge={valuation.costKRW > 0 ? <Delta pct={valuation.returnPct} /> : undefined}
      footer={
        <>
          <Text tone="muted-foreground">
            {ko.home.cash} <Money value={cash} tone="foreground" weight="medium" /> · {ko.home.investments}{' '}
            <Money value={valuation.valueKRW} tone="foreground" weight="medium" />
          </Text>
          {valuation.costKRW > 0 ? (
            <StatLine label={ko.home.totalPnl} explain={<ExplainButton term="unrealized" />}>
              <Delta amount={valuation.unrealizedKRW} />
            </StatLine>
          ) : null}
          {latest ? (
            <Text size="xs" tone="muted-foreground">
              {ko.home.asOf[CAN.fetchQuotes ? 'fetch' : 'manual'](
                formatQuoteWhen({ asOf: latest, source: CAN.fetchQuotes ? 'live' : 'manual' }),
              )}
            </Text>
          ) : null}
        </>
      }
    />
  );
}
