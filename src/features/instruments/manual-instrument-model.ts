// 직접 추가: what the form's fields make, checked before anything is saved. Pure, tested.

import { buildSymbol, KR_CODE_RE, marketCurrency, normalizeCode } from '@/domain/market';
import type { Market } from '@/domain/market';
import type { Instrument, InstrumentKind } from '@/domain/types';
import { LIMITS, parseInstrument, parseNumberInput, parseSymbol } from '@/domain/validate';
import { ko } from '@/strings/ko';

export type ManualValues = { code: string; market: Market | null; name: string; kind: InstrumentKind; price: string };
export type ManualErrors = Partial<Record<'code' | 'market' | 'name' | 'price', string>>;
export type ManualResult = { ok: true; instrument: Instrument; price: number | null } | { ok: false; errors: ManualErrors };

/** Whether the text is a code at all, on some market. */
export const isCode = (code: string) => KR_CODE_RE.test(normalizeCode(code)) || parseSymbol(normalizeCode(code)) !== null;

/**
 * The instrument and optional price the form adds. The market is required: it decides the
 * symbol's suffix (코스피 .KS, 코스닥 .KQ) and the currency (해외 is dollars, both KRX markets won).
 */
export function parseManualInstrument(v: ManualValues): ManualResult {
  const codeOk = isCode(v.code);
  const symbol = codeOk && v.market ? buildSymbol(v.code, v.market) : null;
  const price = v.price.trim() ? parseNumberInput(v.price, LIMITS.price) : null;
  const errors: ManualErrors = {};
  if (!codeOk) errors.code = ko.instrumentForm.directFormatError;
  else if (!v.market) errors.market = ko.instrumentForm.marketError;
  else if (!symbol) errors.market = ko.instrumentForm.marketMismatch;
  if (!v.name.trim()) errors.name = ko.instrumentForm.nameError;
  if (v.price.trim() && price === null) errors.price = ko.entryForm.priceError;
  const instrument =
    symbol && v.market ? parseInstrument({ symbol, name: v.name, currency: marketCurrency(v.market), kind: v.kind }) : null;
  return instrument && Object.keys(errors).length === 0 ? { ok: true, instrument, price } : { ok: false, errors };
}
