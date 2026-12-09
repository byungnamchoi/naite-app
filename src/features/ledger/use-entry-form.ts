import { useCallback, useEffect, useMemo, useState } from 'react';

import { CAN } from '@/config/data-sources';
import { ENTRY_KINDS, isOneOf } from '@/domain/categories';
import { monthOf, parseISODate } from '@/domain/dates';
import { defaultInstrument } from '@/domain/instrument-choices';
import { draftFromPlan } from '@/domain/plans';
import { autoFxOn } from '@/domain/fx';
import { pricesFromTrade } from '@/domain/prices';
import type { CashEntry, Entry, EntryKind, Favorite, ISODate } from '@/domain/types';
import { USDKRW_SYMBOL } from '@/domain/types';
import type { CardSms } from '@/domain/card-sms';
import { newId } from '@/lib/id';
import { numberText } from '@/lib/number-field';
import { rateOf, today, useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';

import type { EntryFormErrors, EntryFormValues } from './entry-form-model';
import {
  applyCardSms,
  applyFavorite,
  applySuggestion,
  fillKnownPricing,
  defaultValues,
  isDirty,
  parseEntryForm,
  priceText,
  valuesFromEntry,
} from './entry-form-model';

export type EntryFormMode =
  | { type: 'new'; kind: EntryKind; symbol?: string; date?: ISODate; copyOf?: Entry }
  | { type: 'edit'; entry: Entry }
  | { type: 'plan'; draft: Entry };

export type EntryRouteParams = { id?: string; kind?: string; planId?: string; symbol?: string; date?: string; copy?: string };

/** Decides what the sheet is doing from its route params. */
export function useEntryFormMode(params: EntryRouteParams): EntryFormMode | null {
  const entries = useLedger((s) => s.entries);
  const plans = useLedger((s) => s.plans);
  const instruments = useLedger((s) => s.instruments);
  const quotes = useLedger((s) => s.quotes);
  const lastUsed = useLedger((s) => s.lastUsed);
  // Computed once: a plan draft is priced at the moment the sheet opens.
  const [mode] = useState<EntryFormMode | null>(() => {
    if (params.id) {
      const entry = entries.find((e) => e.id === params.id);
      return entry ? { type: 'edit', entry } : null;
    }
    if (params.copy) {
      const entry = entries.find((e) => e.id === params.copy);
      return entry ? { type: 'new', kind: entry.kind, copyOf: entry } : null;
    }
    if (params.planId) {
      const plan = plans.find((p) => p.id === params.planId);
      if (!plan) return null;
      const t = plan.template;
      const inst = t.kind === 'invest' ? instruments[t.symbol] : undefined;
      const quote = inst ? quotes[inst.symbol] : undefined;
      const fx = rateOf(useLedger.getState())?.rate ?? 0;
      const pricing = inst ? { price: quote?.price ?? 0, currency: inst.currency, fxRate: inst.currency === 'KRW' ? 1 : fx } : null;
      const draft = draftFromPlan(plan, monthOf(today()), today(), pricing);
      return draft ? { type: 'plan', draft } : null;
    }
    const kind = isOneOf(ENTRY_KINDS, params.kind) ? params.kind : lastUsed.kind;
    const symbol = params.symbol && instruments[params.symbol] ? params.symbol : undefined;
    const date = params.date ? parseISODate(params.date) : null;
    return { type: 'new', kind, symbol, date: date && date <= today() ? date : undefined };
  });
  return mode;
}

/** A short message about what just happened to the form, read out politely. */
export type FormNotice = { id: number; text: string };

/** Form state, defaults, the ways to fill it, and save for one entry. */
export function useEntryForm(mode: EntryFormMode) {
  const entries = useLedger((s) => s.entries);
  const instruments = useLedger((s) => s.instruments);
  const addEntry = useLedger((s) => s.addEntry);
  const updateEntry = useLedger((s) => s.updateEntry);
  const quotes = useLedger((s) => s.quotes);
  const setQuotes = useLedger((s) => s.setQuotes);
  const tax = useTaxonomy();
  // Where prices are typed, a trade's price (and, without automatic rates, a dollar trade's rate)
  // can become the current price, so a regular buyer rarely updates prices separately. On unless
  // the user turns it off.
  const [usePrice, setUsePrice] = useState(true);
  const tradePrices = (entry: Entry, stored = useLedger.getState().quotes) =>
    !CAN.fetchQuotes && entry.kind === 'trade'
      ? pricesFromTrade(entry, stored, {
          today: today(),
          now: new Date(),
          withRate: !autoFxOn(useLedger.getState().settings, CAN.fetchFx),
        })
      : [];

  const existing = mode.type === 'edit' ? mode.entry : mode.type === 'plan' ? mode.draft : null;
  const [id, setId] = useState(() => existing?.id ?? newId());
  // The instrument asked for (a holding's 매매 기록), else the last one traded.
  const firstSymbol = defaultInstrument(instruments, entries, mode.type === 'new' ? mode.symbol : null);

  /** Price and rate for `symbol` from the latest store (an instrument just picked may be newer than this render). */
  function withPricing(v: EntryFormValues, symbol: string): EntryFormValues {
    const now = useLedger.getState();
    const inst = now.instruments[symbol];
    const quote = now.quotes[symbol];
    const fx = rateOf(now)?.rate;
    return {
      ...v,
      symbol,
      price: quote && inst ? priceText(quote.price, inst.currency) : '',
      fx: inst?.currency === 'USD' && fx ? numberText(fx, 'decimal') : '',
    };
  }

  /** A fresh form of `kind` on `date`, from what was used last (read now, so it includes a save just made). */
  const fresh = (kind: EntryKind, date: ISODate): EntryFormValues => {
    const v = defaultValues({ kind, date, lastUsed: useLedger.getState().lastUsed, taxonomy: tax });
    return firstSymbol ? withPricing(v, firstSymbol) : v;
  };

  const [initial, setInitial] = useState<EntryFormValues>(() => {
    if (mode.type === 'new') {
      const blank = fresh(mode.kind, mode.date ?? today());
      // A copy is a new entry: the old one's content, today's date, its own id, no plan link.
      return mode.copyOf ? { ...valuesFromEntry(mode.copyOf, blank), date: blank.date } : blank;
    }
    const v = valuesFromEntry(existing!, fresh(existing!.kind, today()));
    // A plan draft without a known price leaves the price for the user.
    return mode.type === 'plan' && existing!.kind === 'trade' && existing!.price === 0 ? { ...v, price: '', quantity: '' } : v;
  });
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<EntryFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const say = (text: string) => setNotice({ id: Date.now(), text });

  const otherEntries = useMemo(() => entries.filter((e) => e.id !== id), [entries, id]);
  const plan = existing?.plan;

  const set = useCallback(
    <K extends keyof EntryFormValues>(key: K, value: EntryFormValues[K]) => {
      setValues((v) => (key === 'symbol' && typeof value === 'string' ? withPricing(v, value) : { ...v, [key]: value }));
      setErrors({});
    },
    // withPricing reads the store itself; nothing else here changes between renders.
    [],
  );

  // A price or rate that arrives while the form is open (an instrument just picked, a refresh)
  // fills its field only if still empty (fillKnownPricing). The store is the outside system here.
  useEffect(
    () =>
      useLedger.subscribe((now, before) => {
        if (now.quotes === before.quotes && now.fx === before.fx) return;
        setValues((v) =>
          v.symbol
            ? fillKnownPricing(v, {
                instrument: now.instruments[v.symbol],
                price: now.quotes[v.symbol]?.price,
                usdKrw: rateOf(now)?.rate,
              })
            : v,
        );
      }),
    [],
  );
  const replace = (next: EntryFormValues, message?: string) => {
    setValues(next);
    setErrors({});
    if (message) say(message);
  };

  const parse = () => parseEntryForm(values, { id, plan, instruments, otherEntries, today: today() });

  /** Returns true when saved. */
  const save = (): boolean => {
    setSubmitted(true);
    const result = parse();
    if ('errors' in result) {
      setErrors(result.errors);
      return false;
    }
    const prices = usePrice ? tradePrices(result.entry) : [];
    if (mode.type === 'edit') updateEntry(result.entry);
    else addEntry(result.entry);
    // A plan's month already recorded is not added again (appendEntry); its price is not used either.
    const saved = useLedger.getState().entries.some((e) => e === result.entry);
    if (prices.length > 0 && (mode.type === 'edit' || saved)) setQuotes(prices);
    return true;
  };

  /** 저장 후 계속: saves, then starts a fresh form of the same kind on the same date. */
  const saveAndNext = (message: string): boolean => {
    if (!save()) return false;
    const next = fresh(values.kind, values.date);
    setId(newId());
    setInitial(next);
    setValues(next);
    setSubmitted(false);
    setErrors({});
    say(message);
    return true;
  };

  const preview = parse();
  const offered = 'entry' in preview ? tradePrices(preview.entry, quotes) : [];
  return {
    /** Shown when the trade would set a price: whether the rate comes along, and the choice. */
    priceOffer: offered.length > 0 ? { rate: offered.some((q) => q.symbol === USDKRW_SYMBOL) } : null,
    usePrice,
    setUsePrice,
    values,
    set,
    errors: submitted ? errors : {},
    save,
    saveAndNext,
    preview: 'entry' in preview ? preview.entry : null,
    id,
    dirty: isDirty(values, initial),
    notice,
    say,
    applyFavorite: (f: Favorite, message: string) => replace(applyFavorite(values, f), message),
    applySuggestion: (e: CashEntry, message: string) => replace(applySuggestion(values, e), message),
    /** The card message panel reports the result itself, next to where the user pasted. */
    applyCardSms: (sms: CardSms) => replace(applyCardSms(values, sms, today())),
  };
}

export type EntryForm = ReturnType<typeof useEntryForm>;
