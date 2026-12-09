// The entry form's boundary: text the user typed in, a valid ledger Entry out
// (or field errors), plus the ways a form gets filled (defaults, a favorite, a
// past memo, a card message). No React here, so it is unit-tested directly.

import type { AmountResult } from '@/domain/amount-expr';
import { evaluateAmount, formatExpression } from '@/domain/amount-expr';
import type { CardSms } from '@/domain/card-sms';
import { parseISODate } from '@/domain/dates';
import { holdings } from '@/domain/portfolio';
import type { Taxonomy } from '@/domain/taxonomy';
import type {
  CashEntry,
  CategoryId,
  CategoryKind,
  Entry,
  EntryKind,
  Favorite,
  FavoriteTemplate,
  Instrument,
  ISODate,
  LastUsed,
  PlanRef,
  TagId,
  TradeSide,
} from '@/domain/types';
import { cleanText, inBounds, LIMITS, parseNumberInput, TEXT_LIMITS } from '@/domain/validate';
import { formatQuantity } from '@/lib/format';
import { numberText } from '@/lib/number-field';
import { ko } from '@/strings/ko';

export type EntryFormValues = {
  kind: EntryKind;
  /** What was typed: a number or a sum such as "12,000+3,500×2". */
  amount: string;
  /** The chosen category per kind, so switching kind and back keeps each. */
  category: Record<CategoryKind, CategoryId>;
  tags: Record<EntryKind, TagId[]>;
  date: ISODate;
  memo: string;
  symbol: string | null;
  side: TradeSide;
  quantity: string;
  price: string;
  fx: string;
};

export type EntryFormField = 'amount' | 'symbol' | 'quantity' | 'price' | 'fx' | 'date';
export type EntryFormErrors = Partial<Record<EntryFormField, string>>;

export type EntryFormContext = {
  id: string;
  plan?: PlanRef;
  instruments: Record<string, Instrument>;
  /** The ledger without the entry being edited, to cap sells at the held quantity. */
  otherEntries: readonly Entry[];
  /** Entries record what happened, so none may be dated after today. */
  today: ISODate;
};

/** The amount as a whole number of won within limits, or the message to show. */
export function parseAmount(text: string): { value: number } | { error: string } {
  const r = evaluateAmount(text);
  if ('error' in r) return { error: r.error === 'empty' ? ko.entryForm.amountError : ko.entryForm.calcError[r.error] };
  return inBounds(r.value, LIMITS.amountKRW) ? { value: r.value } : { error: ko.entryForm.amountError };
}

/** The live result under the amount field: the value so far, ignoring a trailing operator. */
export const previewAmount = (text: string): AmountResult => evaluateAmount(text, { partial: true });

export function parseEntryForm(v: EntryFormValues, ctx: EntryFormContext): { entry: Entry } | { errors: EntryFormErrors } {
  const memo = cleanText(v.memo, TEXT_LIMITS.memo) || undefined;
  const date = parseISODate(v.date);
  const dateError = !date ? ko.entryForm.dateError : date > ctx.today ? ko.entryForm.futureDateError : null;
  const base = { id: ctx.id, date: v.date, memo, ...(ctx.plan ? { plan: ctx.plan } : {}), tagIds: [...v.tags[v.kind]] };

  if (v.kind !== 'trade') {
    const amount = parseAmount(v.amount);
    if ('error' in amount || dateError) {
      return { errors: { ...('error' in amount ? { amount: amount.error } : {}), ...(dateError ? { date: dateError } : {}) } };
    }
    return { entry: { ...base, kind: v.kind, amountKRW: amount.value, categoryId: v.category[v.kind] } };
  }

  const errors: EntryFormErrors = dateError ? { date: dateError } : {};
  const instrument = v.symbol ? ctx.instruments[v.symbol] : undefined;
  if (!instrument) errors.symbol = ko.entryForm.noInstruments;
  const quantity = parseNumberInput(v.quantity, LIMITS.quantity);
  if (quantity === null) errors.quantity = ko.entryForm.quantityError;
  const price = parseNumberInput(v.price, LIMITS.price);
  if (price === null) errors.price = ko.entryForm.priceError;
  const fxRate = instrument?.currency === 'USD' ? parseNumberInput(v.fx, LIMITS.fxRate) : 1;
  if (fxRate === null) errors.fx = ko.entryForm.fxError;

  if (instrument && quantity !== null && v.side === 'sell') {
    const held = holdings(ctx.otherEntries).find((h) => h.symbol === instrument.symbol)?.quantity ?? 0;
    if (quantity > held + 1e-9) errors.quantity = ko.entryForm.sellTooMuch(formatQuantity(held));
  }

  if (!instrument || quantity === null || price === null || fxRate === null || Object.keys(errors).length > 0) return { errors };
  return {
    entry: { ...base, kind: 'trade', symbol: instrument.symbol, side: v.side, quantity, price, currency: instrument.currency, fxRate },
  };
}

/** The remembered category when it can still be chosen, else the first one that can. */
function startCategory(tax: Taxonomy, lastUsed: LastUsed, kind: CategoryKind): CategoryId {
  const remembered = tax.category(lastUsed[kind].categoryId);
  return remembered && !remembered.hidden ? remembered.id : (tax.choosable(kind)[0]?.id ?? lastUsed[kind].categoryId);
}

/** A fresh form: the remembered kind, category and tags, today (or the day the user came from). */
export function defaultValues(o: { kind: EntryKind; date: ISODate; lastUsed: LastUsed; taxonomy: Taxonomy }): EntryFormValues {
  const known = (ids: TagId[]) => ids.filter((id) => o.taxonomy.tag(id));
  return {
    kind: o.kind,
    amount: '',
    category: { income: startCategory(o.taxonomy, o.lastUsed, 'income'), expense: startCategory(o.taxonomy, o.lastUsed, 'expense') },
    tags: { income: known(o.lastUsed.income.tagIds), expense: known(o.lastUsed.expense.tagIds), trade: known(o.lastUsed.trade.tagIds) },
    date: o.date,
    memo: '',
    symbol: null,
    side: 'buy',
    quantity: '',
    price: '',
    fx: '',
  };
}

const wonText = (n: number) => numberText(n, 'amount');

/** Form text for an existing entry (editing, copying, or a draft from a plan). */
export function valuesFromEntry(e: Entry, defaults: EntryFormValues): EntryFormValues {
  const common = { ...defaults, kind: e.kind, date: e.date, memo: e.memo ?? '', tags: { ...defaults.tags, [e.kind]: [...e.tagIds] } };
  switch (e.kind) {
    case 'income':
    case 'expense':
      return { ...common, amount: wonText(e.amountKRW), category: { ...defaults.category, [e.kind]: e.categoryId } };
    case 'trade':
      return {
        ...common,
        symbol: e.symbol,
        side: e.side,
        quantity: numberText(e.quantity, 'decimal'),
        price: priceText(e.price, e.currency),
        fx: e.currency === 'USD' ? numberText(e.fxRate, 'decimal') : '',
      };
  }
}

export const priceText = (price: number, currency: Instrument['currency']) => numberText(price, currency === 'KRW' ? 'amount' : 'decimal');

/**
 * A price or USD/KRW rate that became known while a trade form is open fills its field only
 * when the field is still empty; anything the user typed stays. Same object when nothing changes.
 */
export function fillKnownPricing(
  v: EntryFormValues,
  known: { instrument: Instrument | undefined; price: number | undefined; usdKrw: number | undefined },
): EntryFormValues {
  if (v.kind !== 'trade' || !v.symbol || !known.instrument || known.instrument.symbol !== v.symbol) return v;
  const price = v.price === '' && known.price !== undefined ? priceText(known.price, known.instrument.currency) : v.price;
  const fx = known.instrument.currency === 'USD' && v.fx === '' && known.usdKrw ? numberText(known.usdKrw, 'decimal') : v.fx;
  return price === v.price && fx === v.fx ? v : { ...v, price, fx };
}

/** One tap on a favorite: its kind, category, tags, and amount and memo when it has them. The date stays. */
export function applyFavorite(v: EntryFormValues, f: Favorite): EntryFormValues {
  const t = f.template;
  return {
    ...v,
    kind: t.kind,
    category: { ...v.category, [t.kind]: t.categoryId },
    tags: { ...v.tags, [t.kind]: [...t.tagIds] },
    amount: t.amountKRW !== undefined ? wonText(t.amountKRW) : v.amount,
    memo: t.memo ?? v.memo,
  };
}

/** Choosing a past memo fills the rest from the most recent entry that used it. Everything stays editable. */
export function applySuggestion(v: EntryFormValues, e: CashEntry): EntryFormValues {
  return {
    ...v,
    memo: e.memo ?? v.memo,
    amount: wonText(e.amountKRW),
    category: { ...v.category, [e.kind]: e.categoryId },
    tags: { ...v.tags, [e.kind]: [...e.tagIds] },
  };
}

/** A parsed card message becomes an expense draft: amount, merchant as memo, and its date when not in the future. */
export function applyCardSms(v: EntryFormValues, sms: CardSms, today: ISODate): EntryFormValues {
  return {
    ...v,
    kind: 'expense',
    amount: wonText(sms.amountKRW),
    memo: sms.merchant ?? v.memo,
    date: sms.date && sms.date <= today ? sms.date : v.date,
  };
}

/** The template a favorite stores, or null for a trade form. The amount is kept only when it parses. */
export function favoriteFromValues(v: EntryFormValues): FavoriteTemplate | null {
  if (v.kind === 'trade') return null;
  const amount = parseAmount(v.amount);
  const memo = cleanText(v.memo, TEXT_LIMITS.memo);
  return {
    kind: v.kind,
    categoryId: v.category[v.kind],
    tagIds: [...v.tags[v.kind]],
    ...('value' in amount ? { amountKRW: amount.value } : {}),
    ...(memo ? { memo } : {}),
  };
}

/** Anything the user would lose by closing: compares what they can see and save. */
export function isDirty(v: EntryFormValues, initial: EntryFormValues): boolean {
  const visible = (x: EntryFormValues) =>
    JSON.stringify([
      x.kind,
      formatExpression(x.amount),
      x.kind === 'trade' ? null : x.category[x.kind],
      x.tags[x.kind],
      x.date,
      x.memo.trim(),
      x.symbol,
      x.side,
      x.quantity,
      x.price,
      x.fx,
    ]);
  return visible(v) !== visible(initial);
}
