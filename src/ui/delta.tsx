import { Minus, TrendingDown, TrendingUp } from 'lucide-react-native';

import { formatNumber, formatPct, formatWon, MASK } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';

import { Badge } from './badge';
import { deltaTone } from './use-theme';

const ICONS = { gain: TrendingUp, loss: TrendingDown, 'muted-foreground': Minus } as const;
const WORDS = { gain: ko.money.gain, loss: ko.money.loss, 'muted-foreground': ko.money.noChange } as const;

/**
 * Gain or loss as an outline badge: arrow, sign and color on screen, and the
 * words 수익/손실 for screen readers. Never color alone. `words` also shows
 * 수익/손실 on screen, for rows read at a glance (투자's holdings).
 */
export function Delta({ amount, pct, words = false }: { amount?: number; pct?: number; words?: boolean }) {
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const tone = amount !== undefined ? deltaTone(amount) : deltaTone((pct ?? 0) * 1000);
  const shownAmount = amount === undefined ? null : hidden ? MASK : formatWon(amount, { sign: true });
  const shownPct = pct === undefined ? null : formatPct(pct);
  const figures = shownAmount && shownPct ? `${shownAmount} (${shownPct})` : (shownAmount ?? shownPct ?? '');
  const label = words ? `${WORDS[tone]} ${figures}` : figures;

  const spokenAmount = amount === undefined ? null : hidden ? ko.common.hiddenAmount : formatWon(Math.abs(amount));
  const spokenPct = pct === undefined ? null : ko.money.percent(formatNumber(Math.abs(pct), 2));
  const spoken = [WORDS[tone], spokenAmount, spokenPct].filter(Boolean).join(', ');

  return <Badge label={label} icon={ICONS[tone]} tone={tone} accessibilityLabel={spoken} />;
}
