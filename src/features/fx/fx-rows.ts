// The 환율 card's rows: each currency in 원 per the unit Korean quotes use (100 엔, 1 달러, 1 유로).

import { FX_CURRENCIES } from '@/domain/categories';
import { FX_UNIT } from '@/domain/fx';
import type { FxCurrency, FxSnapshot } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { ko } from '@/strings/ko';

export type FxRow = {
  code: FxCurrency;
  /** "엔" */
  name: string;
  /** "100 JPY" */
  unit: string;
  /** "820.14원"; null before any rates arrive. */
  value: string | null;
  /** "100엔에 820.14원", the row as a screen reader says it; null with no value. */
  spoken: string | null;
};

/** One row per currency, in order; without rates yet, the rows with no value (the card's placeholders). */
export function fxRows(fx: FxSnapshot | null): FxRow[] {
  return FX_CURRENCIES.map((code) => {
    const name = ko.fx.names[code];
    const value = fx ? `${formatNumber(fx.krw[code], 2)}${ko.common.won}` : null;
    return {
      code,
      name,
      unit: ko.fx.unit(FX_UNIT[code], code),
      value,
      spoken: value ? ko.fx.spoken(FX_UNIT[code], name, value) : null,
    };
  });
}
