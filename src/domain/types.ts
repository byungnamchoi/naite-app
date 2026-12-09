// Core data shape. One append-only ledger of entries; every screen derives from it.

import type {
  BUILTIN_CATEGORY_KEYS,
  CATEGORY_KINDS,
  CURRENCIES,
  FX_CURRENCIES,
  INSTRUMENT_KINDS,
  TAG_COLOR_KEYS,
  TRADE_SIDES,
} from './categories';

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** Local calendar date, `YYYY-MM-DD`. Sorts lexicographically. */
export type ISODate = Brand<string, 'ISODate'>;
/** Calendar month, `YYYY-MM`. */
export type MonthKey = Brand<string, 'MonthKey'>;
/** Full ISO-8601 timestamp, e.g. `2026-12-08T06:30:00.000Z`. */
export type ISODateTime = string;

export type Currency = (typeof CURRENCIES)[number];
export type InstrumentKind = (typeof INSTRUMENT_KINDS)[number];

export type Instrument = {
  symbol: string;
  name: string;
  currency: Currency;
  kind: InstrumentKind;
};

export type TradeSide = (typeof TRADE_SIDES)[number];

// ---- categories and tags: user-owned records, referenced by id ----

export type CategoryId = Brand<string, 'CategoryId'>;
export type TagId = Brand<string, 'TagId'>;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];
export type BuiltinCategoryId = {
  [K in CategoryKind]: `${K}.${(typeof BUILTIN_CATEGORY_KEYS)[K][number]}`;
}[CategoryKind];

export type Category = {
  id: CategoryId;
  kind: CategoryKind;
  name: string;
  /** Position within its kind, ascending. */
  order: number;
  /** One of BUILTIN_CATEGORY_KEYS: can be renamed and hidden, never deleted. */
  builtin: boolean;
  /** Not offered for new entries; still named on old entries and in totals. */
  hidden: boolean;
};

export type TagColor = (typeof TAG_COLOR_KEYS)[number];
export type Tag = { id: TagId; name: string; color: TagColor };

// ---- entries ----

/** Marks an entry as the record of a recurring plan for one month. */
export type PlanRef = { planId: string; month: MonthKey };

type EntryBase = { id: string; date: ISODate; memo?: string; plan?: PlanRef; tagIds: TagId[] };

export type IncomeEntry = EntryBase & {
  kind: 'income';
  amountKRW: number;
  categoryId: CategoryId;
};
export type ExpenseEntry = EntryBase & {
  kind: 'expense';
  amountKRW: number;
  categoryId: CategoryId;
};
export type TradeEntry = EntryBase & {
  kind: 'trade';
  symbol: string;
  side: TradeSide;
  quantity: number;
  /** Per unit, in `currency`. */
  price: number;
  currency: Currency;
  /** KRW per 1 unit of `currency` at trade time. 1 for KRW. */
  fxRate: number;
};

export type Entry = IncomeEntry | ExpenseEntry | TradeEntry;
export type EntryKind = Entry['kind'];
export type CashEntry = IncomeEntry | ExpenseEntry;

// ---- templates: what a plan or a favorite fills in ----

export type PlanTemplate =
  | { kind: 'income'; amountKRW: number; categoryId: CategoryId; tagIds: TagId[] }
  | { kind: 'expense'; amountKRW: number; categoryId: CategoryId; tagIds: TagId[] }
  | { kind: 'invest'; symbol: string; amountKRW: number; tagIds: TagId[] };
export type PlanKind = PlanTemplate['kind'];

export type RecurringPlan = {
  id: string;
  /** 1..31, clamped to the month's length when scheduling. */
  dayOfMonth: number;
  active: boolean;
  template: PlanTemplate;
};

/** A saved income/expense form. The amount is optional: a favorite can preset only the category, tags and memo. */
export type FavoriteTemplate = {
  kind: CategoryKind;
  categoryId: CategoryId;
  tagIds: TagId[];
  amountKRW?: number;
  memo?: string;
};
export type Favorite = { id: string; name: string; template: FavoriteTemplate };

// ---- prices ----

export type QuoteSource = 'live' | 'manual';
export type Quote = {
  symbol: string;
  price: number;
  currency: Currency;
  asOf: ISODateTime;
  source: QuoteSource;
};
export type Quotes = Readonly<Record<string, Quote>>;

/** Key of the USD/KRW rate the user typed (KRW per 1 USD), stored in `Quotes` like any instrument. */
export const USDKRW_SYMBOL = 'KRW=X';

// ---- reference exchange rates ----

export type FxCurrency = (typeof FX_CURRENCIES)[number];

/**
 * The last good set of reference rates: 원 per FX_UNIT[c] units of each currency (1 달러,
 * 100 엔, 1 유로), the day they refer to, and when the app received them. Public data, kept so
 * the app can show the last rates with their date when it cannot fetch.
 */
export type FxSnapshot = { date: ISODate; fetchedAt: ISODateTime; krw: Readonly<Record<FxCurrency, number>> };

export type ProjectionBase = 'netWorth' | 'investments';
/** 기록 list: every month folded (brief) or open (detailed); null = this month open, earlier ones folded. */
export type LedgerMonths = 'brief' | 'detailed' | null;

export type Settings = {
  openingCashKRW: number;
  hideAmounts: boolean;
  appLock: boolean;
  ledgerMonths: LedgerMonths;
  /** 환율 자동으로 받기, in a build that can fetch rates. Off: the app makes no request for them. */
  autoFx: boolean;
  /**
   * When the user last chose automatic rates (turned them on, or 참고 환율 쓰기). A USD/KRW rate
   * typed after this wins over reference rates; one typed before it does not. null: from the start.
   */
  autoFxSince: ISODateTime | null;
  projection: {
    annualReturnPct: number;
    years: number;
    /** null = derive from active invest plans. */
    monthlyContributionKRW: number | null;
    base: ProjectionBase;
  };
};

/** What the next new entry starts with: the kind, category and tags used last, per kind. */
export type LastUsed = {
  kind: EntryKind;
  income: { categoryId: CategoryId; tagIds: TagId[] };
  expense: { categoryId: CategoryId; tagIds: TagId[] };
  trade: { tagIds: TagId[] };
};

/** Everything that persists on device. Schema version: LEDGER_VERSION in migrate.ts. */
export type LedgerData = {
  entries: Entry[];
  plans: RecurringPlan[];
  instruments: Record<string, Instrument>;
  quotes: Record<string, Quote>;
  /** The last reference rates received; null until the first arrive. */
  fx: FxSnapshot | null;
  settings: Settings;
  categories: Category[];
  tags: Tag[];
  favorites: Favorite[];
  lastUsed: LastUsed;
};

export const DEFAULT_SETTINGS: Settings = {
  openingCashKRW: 0,
  hideAmounts: false,
  appLock: false,
  ledgerMonths: null,
  autoFx: true,
  autoFxSince: null,
  projection: { annualReturnPct: 6, years: 20, monthlyContributionKRW: null, base: 'netWorth' },
};
