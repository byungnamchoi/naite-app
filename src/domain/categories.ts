// Closed sets of keys. Labels live in src/strings; types derive from these lists.

export const ENTRY_KINDS = ['income', 'expense', 'trade'] as const;
export const CATEGORY_KINDS = ['income', 'expense'] as const;
export const TRADE_SIDES = ['buy', 'sell'] as const;
export const PLAN_KINDS = ['invest', 'income', 'expense'] as const;
export const INSTRUMENT_KINDS = ['stock', 'etf'] as const;
export const CURRENCIES = ['KRW', 'USD'] as const;
/** Currencies whose reference rate against 원 the app shows. Only USD is also a holding currency. */
export const FX_CURRENCIES = ['USD', 'JPY', 'EUR'] as const;

/**
 * The categories every ledger starts with, per kind, in display order. Their ids are
 * `<kind>.<key>` (`expense.food`): the key is what schema v1 stored in `category`,
 * prefixed because `other` exists in both kinds. Users can rename, reorder and hide
 * them, never delete them. Default names: `ko.builtinCategory`.
 */
export const BUILTIN_CATEGORY_KEYS = {
  income: ['salary', 'side', 'dividend', 'other'],
  expense: ['food', 'housing', 'transport', 'shopping', 'leisure', 'health', 'education', 'other'],
} as const;

/** Tag colors: keys into the token palette `TAG_COLORS` in src/ui/tokens.ts. */
export const TAG_COLOR_KEYS = ['gray', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'] as const;

/** Display precision per currency. */
export const CURRENCY_DECIMALS = { KRW: 0, USD: 2 } as const;

export const isOneOf = <T extends string>(list: readonly T[], x: unknown): x is T =>
  typeof x === 'string' && (list as readonly string[]).includes(x);
