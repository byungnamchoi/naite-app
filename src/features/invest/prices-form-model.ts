// 가격 한꺼번에 입력: one field per price, only filled-in fields saved. Pure, tested.

import type { Currency, Quote } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import { LIMITS, parseNumberInput } from '@/domain/validate';
import { priceText } from '@/features/ledger/entry-form-model';
import { formatAmountInput } from '@/lib/format';
import { ko } from '@/strings/ko';

/** One field: an instrument's price in its own currency, or the USD/KRW rate in 원. */
export type PriceRow = { symbol: string; currency: Currency; current: number | null };

/** A field's placeholder: the price in use, formatted as the user would type it. */
export const placeholderText = (r: PriceRow) =>
  r.current === null
    ? ''
    : r.currency === 'KRW' && r.symbol !== USDKRW_SYMBOL
      ? priceText(r.current, r.currency)
      : formatAmountInput(String(r.current), { decimals: true });

export type BulkResult = { quotes: Quote[] } | { errors: Record<string, string> };

/**
 * New manual quotes for the fields the user filled in, stamped `now`. An empty field keeps its
 * price and date. The same price typed again is saved too: it says the price was checked today.
 * Any unreadable field fails the whole save, so nothing half-saves.
 */
export function parseBulkPrices(rows: readonly PriceRow[], values: Readonly<Record<string, string>>, now: Date): BulkResult {
  const quotes: Quote[] = [];
  const errors: Record<string, string> = {};
  for (const r of rows) {
    const text = (values[r.symbol] ?? '').trim();
    if (text === '') continue;
    const fx = r.symbol === USDKRW_SYMBOL;
    const value = parseNumberInput(text, fx ? LIMITS.fxRate : LIMITS.price);
    if (value === null) errors[r.symbol] = fx ? ko.pricesForm.fxError : ko.entryForm.priceError;
    else quotes.push({ symbol: r.symbol, price: value, currency: fx ? 'KRW' : r.currency, asOf: now.toISOString(), source: 'manual' });
  }
  return Object.keys(errors).length > 0 ? { errors } : { quotes };
}
