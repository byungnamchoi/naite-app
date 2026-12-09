// Persisted-schema migrations. Each step takes the raw JSON of the previous
// version and returns the raw JSON of the next one; parseLedgerData validates
// the result. Steps are pure and idempotent: a blob that is already current
// comes back equal, so a retried or repeated migration cannot change data.

import { BUILTIN_CATEGORY_KEYS, CATEGORY_KINDS, ENTRY_KINDS, isOneOf } from './categories';
import type { CategoryKind } from './types';
import type { CategoryNames } from './taxonomy';
import { builtinCategories, defaultLastUsed, NAME_MAX, nameKey, normalizeName } from './taxonomy';

/**
 * 1: first schema. Income/expense entries and plans held `category` as a key.
 * 2: categories, tags and favorites are records; entries and plans hold
 *    `categoryId` and `tagIds`; lastUsed remembers kind, category and tags per kind.
 * 3: reference exchange rates: `fx` holds the last ones received, and settings hold
 *    환율 자동으로 받기 (`autoFx`) and when it was chosen (`autoFxSince`).
 */
export const LEDGER_VERSION = 3;

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

/** `now`: when the migration runs, for a step that records it (v2 → v3). */
export function migrateLedger(state: unknown, fromVersion: number, names: CategoryNames, now: Date): unknown {
  let s = state;
  if (fromVersion < 2) s = v1ToV2(s, names);
  if (fromVersion < 3) s = v2ToV3(s, now);
  return s;
}

/**
 * v2 → v3. Automatic rates start on, chosen `now`: a USD/KRW rate typed before the upgrade was
 * typed for want of one, so the reference rate replaces it once it arrives (src/domain/fx.ts);
 * the typed quote itself stays as it was. No rates yet. Fields already there are kept, except a
 * null `autoFxSince`, which a v2 blob can only hold from a newer build's defaults, not a choice.
 */
function v2ToV3(state: unknown, now: Date): unknown {
  if (!isRec(state)) return state;
  const settings = isRec(state.settings) ? state.settings : {};
  return {
    ...state,
    fx: state.fx ?? null,
    settings: {
      ...settings,
      autoFx: typeof settings.autoFx === 'boolean' ? settings.autoFx : true,
      autoFxSince: typeof settings.autoFxSince === 'string' ? settings.autoFxSince : now.toISOString(),
    },
  };
}

/**
 * v1 → v2. Built-in keys map to `<kind>.<key>`. Any other `category` string (v1 rejected
 * them, but an older blob may hold one) becomes a category of its own: NFC-normalized,
 * trimmed, deduplicated case- and space-insensitively, matched to a built-in by name first.
 */
function v1ToV2(state: unknown, names: CategoryNames): unknown {
  if (!isRec(state)) return state;
  const categories: Rec[] = Array.isArray(state.categories) ? [...state.categories] : builtinCategories(names);

  const resolve = (kind: CategoryKind, raw: string): string => {
    if ((BUILTIN_CATEGORY_KEYS[kind] as readonly string[]).includes(raw)) return `${kind}.${raw}`;
    const name = [...normalizeName(raw)].slice(0, NAME_MAX).join('');
    if (!name) return `${kind}.other`;
    const key = nameKey(name);
    const found = categories.find((c) => c.kind === kind && typeof c.name === 'string' && nameKey(c.name) === key);
    if (typeof found?.id === 'string') return found.id;
    const id = `${kind}.custom.${key}`;
    const order = Math.max(-1, ...categories.filter((c) => c.kind === kind).map((c) => (typeof c.order === 'number' ? c.order : 0))) + 1;
    categories.push({ id, kind, name, order, builtin: false, hidden: false });
    return id;
  };

  /** Income/expense records: `category` → `categoryId`. Everything: `tagIds` defaults to []. */
  const upgrade = (x: unknown): unknown => {
    if (!isRec(x)) return x;
    const { category, ...rest } = x;
    const tagIds = Array.isArray(x.tagIds) ? x.tagIds : [];
    if (isOneOf(CATEGORY_KINDS, x.kind) && x.categoryId === undefined && typeof category === 'string') {
      return { ...rest, categoryId: resolve(x.kind, category), tagIds };
    }
    return { ...x, tagIds };
  };

  const entries = Array.isArray(state.entries) ? state.entries.map(upgrade) : state.entries;
  const plans = Array.isArray(state.plans)
    ? state.plans.map((p) => (isRec(p) && isRec(p.template) ? { ...p, template: upgrade(p.template) } : p))
    : state.plans;

  return {
    ...state,
    entries,
    plans,
    categories,
    tags: Array.isArray(state.tags) ? state.tags : [],
    favorites: Array.isArray(state.favorites) ? state.favorites : [],
    lastUsed: upgradeLastUsed(state.lastUsed, resolve),
  };
}

function upgradeLastUsed(x: unknown, resolve: (kind: CategoryKind, raw: string) => string): unknown {
  if (!isRec(x)) return defaultLastUsed();
  // Already v2: every kind holds a record.
  if (isRec(x.income) || isRec(x.expense)) return x;
  const d = defaultLastUsed();
  return {
    kind: isOneOf(ENTRY_KINDS, x.kind) ? x.kind : d.kind,
    income: { categoryId: typeof x.income === 'string' ? resolve('income', x.income) : d.income.categoryId, tagIds: [] },
    expense: { categoryId: typeof x.expense === 'string' ? resolve('expense', x.expense) : d.expense.categoryId, tagIds: [] },
    trade: { tagIds: [] },
  };
}
