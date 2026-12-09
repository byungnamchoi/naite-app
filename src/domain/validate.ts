// Boundary parsers. User input and the persisted blob both pass through here
// before reaching the ledger; inside the app the types are trusted.

import {
  CATEGORY_KINDS,
  CURRENCIES,
  ENTRY_KINDS,
  FX_CURRENCIES,
  INSTRUMENT_KINDS,
  isOneOf,
  TAG_COLOR_KEYS,
  TRADE_SIDES,
} from './categories';
import { parseISODate, parseMonthKey } from './dates';
import type { CategoryNames } from './taxonomy';
import { builtinCategories, defaultLastUsed, emptyLedgerData, fallbackCategoryId, NAME_MAX, normalizeName } from './taxonomy';
import type {
  Category,
  CategoryId,
  CategoryKind,
  Entry,
  Favorite,
  FxCurrency,
  FxSnapshot,
  Instrument,
  LastUsed,
  LedgerData,
  PlanRef,
  PlanTemplate,
  Quote,
  RecurringPlan,
  Settings,
  Tag,
  TagId,
} from './types';
import { DEFAULT_SETTINGS } from './types';

export type Bound = { min: number; max: number; integer?: boolean };

/** One table of sane ranges for every number a user can enter. */
export const LIMITS = {
  amountKRW: { min: 1, max: 1e12, integer: true },
  openingCashKRW: { min: 0, max: 1e13, integer: true },
  monthlyContributionKRW: { min: 0, max: 1e10, integer: true },
  quantity: { min: 0.0001, max: 1e9 },
  price: { min: 0.0001, max: 1e9 },
  fxRate: { min: 1, max: 1e5 },
  dayOfMonth: { min: 1, max: 31, integer: true },
  annualReturnPct: { min: -20, max: 30 },
  years: { min: 1, max: 50, integer: true },
} as const satisfies Record<string, Bound>;

export const TEXT_LIMITS = { memo: 60, name: 60, id: 80 } as const;
export const SYMBOL_RE = /^[A-Z0-9^][A-Z0-9.=^-]{0,19}$/;

export function inBounds(x: unknown, b: Bound): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x >= b.min && x <= b.max && (!b.integer || Number.isInteger(x));
}

/** Parses what a user typed ("1,234,000", "12.5") into a bounded number, or null. */
export function parseNumberInput(text: string, b: Bound): number | null {
  const cleaned = text.replace(/[,\s원₩$]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return inBounds(n, b) ? n : null;
}

/** Strips control characters and caps length. */
export function cleanText(s: string, max: number): string {
  return s
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .trim()
    .slice(0, max);
}

export function parseSymbol(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  const upper = s.trim().toUpperCase();
  return SYMBOL_RE.test(upper) ? upper : null;
}

// ---- persisted blob ----

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number) => (typeof x === 'string' && x.length > 0 && x.length <= max ? x : null);
const optText = (x: unknown, max: number) => (typeof x === 'string' && x.length > 0 ? cleanText(x, max) || undefined : undefined);

function parsePlanRef(x: unknown): PlanRef | undefined | null {
  if (x === undefined) return undefined;
  if (!isRec(x)) return null;
  const planId = str(x.planId, TEXT_LIMITS.id);
  const month = typeof x.month === 'string' ? parseMonthKey(x.month) : null;
  return planId && month ? { planId, month } : null;
}

/** Ids the blob may point at: category id → kind, and the tag ids that exist. */
type Refs = { categoryKind: ReadonlyMap<string, CategoryKind>; tagIds: ReadonlySet<string> };

/**
 * A category id of the right kind. A dangling one (only a damaged blob has it) lands
 * in the kind's built-in "other", so the amount still counts.
 */
function categoryRef(x: unknown, kind: CategoryKind, refs: Refs): CategoryId | null {
  if (typeof x !== 'string') return null;
  return refs.categoryKind.get(x) === kind ? (x as CategoryId) : fallbackCategoryId(kind);
}

/** Known tag ids, each once. Unknown ones are dropped from the list, not the record. */
const tagRefs = (x: unknown, refs: Refs): TagId[] =>
  Array.isArray(x) ? ([...new Set(x)].filter((t) => typeof t === 'string' && refs.tagIds.has(t)) as TagId[]) : [];

export function parseEntry(x: unknown, refs: Refs): Entry | null {
  if (!isRec(x)) return null;
  const id = str(x.id, TEXT_LIMITS.id);
  const date = typeof x.date === 'string' ? parseISODate(x.date) : null;
  const plan = parsePlanRef(x.plan);
  if (!id || !date || plan === null) return null;
  const base = { id, date, memo: optText(x.memo, TEXT_LIMITS.memo), ...(plan ? { plan } : {}), tagIds: tagRefs(x.tagIds, refs) };
  switch (x.kind) {
    case 'income':
    case 'expense': {
      const categoryId = categoryRef(x.categoryId, x.kind, refs);
      return inBounds(x.amountKRW, LIMITS.amountKRW) && categoryId ? { ...base, kind: x.kind, amountKRW: x.amountKRW, categoryId } : null;
    }
    case 'trade': {
      const symbol = parseSymbol(x.symbol);
      const fxOk = x.currency === 'KRW' ? x.fxRate === 1 : inBounds(x.fxRate, LIMITS.fxRate);
      if (
        !symbol ||
        !isOneOf(TRADE_SIDES, x.side) ||
        !isOneOf(CURRENCIES, x.currency) ||
        !inBounds(x.quantity, LIMITS.quantity) ||
        !inBounds(x.price, LIMITS.price) ||
        !fxOk
      )
        return null;
      return {
        ...base,
        kind: 'trade',
        symbol,
        side: x.side,
        quantity: x.quantity,
        price: x.price,
        currency: x.currency,
        fxRate: x.fxRate as number,
      };
    }
    default:
      return null;
  }
}

function parseTemplate(x: unknown, refs: Refs): PlanTemplate | null {
  if (!isRec(x) || !inBounds(x.amountKRW, LIMITS.amountKRW)) return null;
  const amountKRW = x.amountKRW;
  const tagIds = tagRefs(x.tagIds, refs);
  switch (x.kind) {
    case 'income':
    case 'expense': {
      const categoryId = categoryRef(x.categoryId, x.kind, refs);
      return categoryId ? { kind: x.kind, amountKRW, categoryId, tagIds } : null;
    }
    case 'invest': {
      const symbol = parseSymbol(x.symbol);
      return symbol ? { kind: 'invest', symbol, amountKRW, tagIds } : null;
    }
    default:
      return null;
  }
}

export function parsePlan(x: unknown, refs: Refs): RecurringPlan | null {
  if (!isRec(x)) return null;
  const id = str(x.id, TEXT_LIMITS.id);
  const template = parseTemplate(x.template, refs);
  if (!id || !template || !inBounds(x.dayOfMonth, LIMITS.dayOfMonth) || typeof x.active !== 'boolean') return null;
  return { id, dayOfMonth: x.dayOfMonth, active: x.active, template };
}

const name = (x: unknown) => (typeof x === 'string' ? [...normalizeName(x)].slice(0, NAME_MAX).join('') : '');

function parseCategory(x: unknown): Category | null {
  if (!isRec(x)) return null;
  const id = str(x.id, TEXT_LIMITS.id);
  const n = name(x.name);
  if (!id || !n || !isOneOf(CATEGORY_KINDS, x.kind) || typeof x.order !== 'number' || !Number.isFinite(x.order)) return null;
  return { id: id as CategoryId, kind: x.kind, name: n, order: x.order, builtin: x.builtin === true, hidden: x.hidden === true };
}

function parseTag(x: unknown): Tag | null {
  if (!isRec(x)) return null;
  const id = str(x.id, TEXT_LIMITS.id);
  const n = name(x.name);
  return id && n && isOneOf(TAG_COLOR_KEYS, x.color) ? { id: id as TagId, name: n, color: x.color } : null;
}

function parseFavorite(x: unknown, refs: Refs): Favorite | null {
  if (!isRec(x) || !isRec(x.template)) return null;
  const id = str(x.id, TEXT_LIMITS.id);
  const n = name(x.name);
  const t = x.template;
  if (!id || !n || !isOneOf(CATEGORY_KINDS, t.kind)) return null;
  const categoryId = categoryRef(t.categoryId, t.kind, refs);
  if (!categoryId || (t.amountKRW !== undefined && !inBounds(t.amountKRW, LIMITS.amountKRW))) return null;
  const memo = optText(t.memo, TEXT_LIMITS.memo);
  return {
    id,
    name: n,
    template: {
      kind: t.kind,
      categoryId,
      tagIds: tagRefs(t.tagIds, refs),
      ...(t.amountKRW !== undefined ? { amountKRW: t.amountKRW as number } : {}),
      ...(memo ? { memo } : {}),
    },
  };
}

/** Each id once (first wins), and every built-in present: a built-in can be hidden, never lost. */
function withBuiltins(categories: Category[], names: CategoryNames): Category[] {
  const seen = new Set<string>();
  const unique = categories.filter((c) => !seen.has(c.id) && seen.add(c.id));
  const missing = builtinCategories(names).filter((b) => !seen.has(b.id));
  return [...unique, ...missing.map((b) => ({ ...b, order: b.order + 1000 }))];
}

function parseLastUsed(x: unknown, refs: Refs): LastUsed {
  const d = defaultLastUsed();
  const lu = isRec(x) ? x : {};
  const forKind = (kind: CategoryKind) => {
    const v = isRec(lu[kind]) ? (lu[kind] as Rec) : {};
    const categoryId =
      typeof v.categoryId === 'string' && refs.categoryKind.get(v.categoryId) === kind ? (v.categoryId as CategoryId) : d[kind].categoryId;
    return { categoryId, tagIds: tagRefs(v.tagIds, refs) };
  };
  return {
    kind: isOneOf(ENTRY_KINDS, lu.kind) ? lu.kind : d.kind,
    income: forKind('income'),
    expense: forKind('expense'),
    trade: { tagIds: tagRefs(isRec(lu.trade) ? lu.trade.tagIds : undefined, refs) },
  };
}

export function parseInstrument(x: unknown): Instrument | null {
  if (!isRec(x)) return null;
  const symbol = parseSymbol(x.symbol);
  const name = typeof x.name === 'string' ? cleanText(x.name, TEXT_LIMITS.name) : '';
  if (!symbol || !name || !isOneOf(CURRENCIES, x.currency) || !isOneOf(INSTRUMENT_KINDS, x.kind)) return null;
  return { symbol, name, currency: x.currency, kind: x.kind };
}

const isTime = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x));

export function parseQuote(x: unknown): Quote | null {
  if (!isRec(x)) return null;
  const symbol = parseSymbol(x.symbol);
  const asOf = isTime(x.asOf) ? x.asOf : null;
  if (!symbol || !asOf || !inBounds(x.price, LIMITS.price) || !isOneOf(CURRENCIES, x.currency)) return null;
  if (x.source !== 'live' && x.source !== 'manual') return null;
  return { symbol, price: x.price, currency: x.currency, asOf, source: x.source };
}

/** The stored reference rates, or null when absent or not whole (they are fetched again). */
export function parseFxSnapshot(x: unknown): FxSnapshot | null {
  if (!isRec(x) || !isRec(x.krw)) return null;
  const date = typeof x.date === 'string' ? parseISODate(x.date) : null;
  const krw = x.krw;
  if (!date || !isTime(x.fetchedAt) || !FX_CURRENCIES.every((c) => inBounds(krw[c], LIMITS.fxRate))) return null;
  return { date, fetchedAt: x.fetchedAt, krw: Object.fromEntries(FX_CURRENCIES.map((c) => [c, krw[c]])) as Record<FxCurrency, number> };
}

export function parseSettings(x: unknown): Settings {
  const s = isRec(x) ? x : {};
  const p = isRec(s.projection) ? s.projection : {};
  const d = DEFAULT_SETTINGS;
  const pick = <T>(ok: boolean, v: unknown, fallback: T) => (ok ? (v as T) : fallback);
  return {
    openingCashKRW: pick(inBounds(s.openingCashKRW, LIMITS.openingCashKRW), s.openingCashKRW, d.openingCashKRW),
    hideAmounts: pick(typeof s.hideAmounts === 'boolean', s.hideAmounts, d.hideAmounts),
    appLock: pick(typeof s.appLock === 'boolean', s.appLock, d.appLock),
    ledgerMonths: pick(s.ledgerMonths === 'brief' || s.ledgerMonths === 'detailed', s.ledgerMonths, d.ledgerMonths),
    autoFx: pick(typeof s.autoFx === 'boolean', s.autoFx, d.autoFx),
    autoFxSince: pick(s.autoFxSince === null || isTime(s.autoFxSince), s.autoFxSince, d.autoFxSince),
    projection: {
      annualReturnPct: pick(inBounds(p.annualReturnPct, LIMITS.annualReturnPct), p.annualReturnPct, d.projection.annualReturnPct),
      years: pick(inBounds(p.years, LIMITS.years), p.years, d.projection.years),
      monthlyContributionKRW: pick(
        p.monthlyContributionKRW === null || inBounds(p.monthlyContributionKRW, LIMITS.monthlyContributionKRW),
        p.monthlyContributionKRW,
        d.projection.monthlyContributionKRW,
      ),
      base: pick(p.base === 'netWorth' || p.base === 'investments', p.base, d.projection.base),
    },
  };
}

function parseList<T>(x: unknown, parse: (item: unknown) => T | null): { items: T[]; dropped: number } {
  if (!Array.isArray(x)) return { items: [], dropped: x === undefined ? 0 : 1 };
  const items = x.map(parse).filter((v): v is T => v !== null);
  return { items, dropped: x.length - items.length };
}

function parseRecord<T extends { symbol: string }>(x: unknown, parse: (item: unknown) => T | null) {
  const { items, dropped } = parseList(isRec(x) ? Object.values(x) : x === undefined ? [] : null, parse);
  return { record: Object.fromEntries(items.map((i) => [i.symbol, i])) as Record<string, T>, dropped };
}

/**
 * Never throws. Invalid items are dropped one by one and counted, so one
 * corrupt row cannot take the whole ledger down. Unknown shapes become empty.
 * Expects the current schema: run migrateLedger on older blobs first.
 */
export function parseLedgerData(x: unknown, names: CategoryNames): { data: LedgerData; dropped: number } {
  if (!isRec(x)) return { data: emptyLedgerData(names), dropped: x === undefined || x === null ? 0 : 1 };
  const categories = parseList(x.categories, parseCategory);
  const tags = parseList(x.tags, parseTag);
  const allCategories = withBuiltins(categories.items, names);
  const seenTags = new Set<string>();
  const uniqueTags = tags.items.filter((t) => !seenTags.has(t.id) && seenTags.add(t.id));
  const refs: Refs = { categoryKind: new Map(allCategories.map((c) => [c.id, c.kind])), tagIds: seenTags };

  const entries = parseList(x.entries, (e) => parseEntry(e, refs));
  const plans = parseList(x.plans, (p) => parsePlan(p, refs));
  const favorites = parseList(x.favorites, (f) => parseFavorite(f, refs));
  const instruments = parseRecord(x.instruments, parseInstrument);
  const quotes = parseRecord(x.quotes, parseQuote);
  return {
    data: {
      entries: entries.items,
      plans: plans.items,
      instruments: instruments.record,
      quotes: quotes.record,
      fx: parseFxSnapshot(x.fx),
      settings: parseSettings(x.settings),
      categories: allCategories,
      tags: uniqueTags,
      favorites: favorites.items,
      lastUsed: parseLastUsed(x.lastUsed, refs),
    },
    dropped: entries.dropped + plans.dropped + instruments.dropped + quotes.dropped + categories.dropped + tags.dropped + favorites.dropped,
  };
}
