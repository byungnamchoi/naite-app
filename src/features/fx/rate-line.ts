// How the USD/KRW rate in use is named on 투자 and in 가격 한꺼번에 입력: where it came from,
// the rate, and when ("참고 환율 1,317.59원 · 12월 9일 기준", "직접 입력한 환율 1,320.00원 · 12월 9일").

import type { FxRate } from '@/domain/fx';
import { formatMonthDay, formatNumber, formatQuoteWhen } from '@/lib/format';
import { ko } from '@/strings/ko';

/** A reference rate by the day it refers to; any other by when it was typed, fetched or traded. */
export const rateWhen = (fx: FxRate, now = new Date()) =>
  fx.source === 'reference' ? ko.fx.asOf(formatMonthDay(fx.date, now)) : formatQuoteWhen(fx, now);

export const rateLine = (fx: FxRate, now = new Date()) =>
  ko.invest.fxLine(ko.rateSource[fx.source], formatNumber(fx.rate, 2), rateWhen(fx, now));
