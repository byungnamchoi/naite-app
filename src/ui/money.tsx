import { Platform } from 'react-native';

import { formatWon, formatWonKorean, MASK } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';

import type { TextProps } from './text';
import { Text } from './text';

type Props = Omit<TextProps, 'children' | 'tabular'> & {
  value: number;
  /** Show + on positive values (for changes, not balances). */
  sign?: boolean;
  /** "3억 4,560만원" instead of "345,600,000원". */
  korean?: boolean;
  /**
   * A hero number: on native it shrinks to stay on one line at large text sizes
   * instead of breaking between digits. Web has no fit-to-width, so it wraps there.
   */
  fit?: boolean;
};

const FIT = Platform.OS === 'web' ? {} : ({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.4 } as const);

/** Text for one KRW amount. Everything on screen in won goes through here so "금액 숨기기" covers it. */
export function moneyText(value: number, hidden: boolean, { sign = false, korean = false } = {}) {
  if (hidden) return { text: MASK, label: ko.common.hiddenAmount };
  const text = korean ? formatWonKorean(value) : formatWon(value, { sign });
  // Screen readers say "마이너스" for a bare hyphen inconsistently; spell it out.
  const label = value < 0 ? `${ko.money.minus} ${text.replace('-', '')}` : text.replace('+', `${ko.money.plus} `);
  return { text, label };
}

export function Money({ value, sign, korean, fit, ...rest }: Props) {
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const { text, label } = moneyText(value, hidden, { sign, korean });
  return (
    <Text {...rest} {...(fit ? FIT : null)} tabular aria-label={label}>
      {text}
    </Text>
  );
}
