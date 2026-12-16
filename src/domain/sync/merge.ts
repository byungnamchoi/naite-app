// The three-way merge that sync runs. `base` is the server snapshot this device last agreed with,
// `local` the device's ledger now, `remote` the server's snapshot now. Per record, by id (symbol
// for instruments and prices):
//
//   changed on one side only   → that side's version, a deletion included (never resurrected)
//   changed the same on both   → that version
//   changed differently        → this device's version, counted as a conflict; a record deleted
//                                on one side and changed on the other is kept as changed, so an
//                                edit is never lost to a deletion; prices keep the newer one
//
// The settings that sync merge field by field the same way. Afterwards: a plan records each month
// once, and a category, tag or instrument that a kept record still uses is kept too. Lists come
// out in the server's order with this device's additions after. Pure.

import { canonical } from '../canonical';
import type { Category, Entry, Favorite, Instrument, Quote, RecurringPlan, Tag } from '../types';
import type { SharedLedger, SharedSettings } from './shared';

export type MergeResult = {
  merged: SharedLedger;
  /** Records (and settings) both sides changed differently; this device's version was kept. */
  conflicts: number;
};

type Decision<T> = { value: T | undefined; conflict: boolean };

function decide<T>(b: T | undefined, l: T | undefined, r: T | undefined, newer?: (l: T, r: T) => T): Decision<T> {
  const [cb, cl, cr] = [b, l, r].map((x) => (x === undefined ? undefined : canonical(x)));
  if (cl === cr) return { value: l, conflict: false };
  if (cl === cb) return { value: r, conflict: false };
  if (cr === cb) return { value: l, conflict: false };
  if (l === undefined) return { value: r, conflict: true };
  if (r === undefined) return { value: l, conflict: true };
  return newer ? { value: newer(l, r), conflict: false } : { value: l, conflict: true };
}

/**
 * Keyed records: the server's order first, then what only this device has, in its order. So a
 * device that changed nothing gets the server's list exactly, and two devices never trade
 * differently ordered copies of the same records back and forth.
 */
function mergeKeyed<T>(
  key: (x: T) => string,
  base: readonly T[],
  local: readonly T[],
  remote: readonly T[],
  newer?: (l: T, r: T) => T,
): { list: T[]; conflicts: number } {
  const index = (xs: readonly T[]) => new Map(xs.map((x) => [key(x), x]));
  const [b, l, r] = [index(base), index(local), index(remote)];
  const keys = [...r.keys(), ...[...l.keys()].filter((k) => !r.has(k))];
  const list: T[] = [];
  let conflicts = 0;
  for (const k of keys) {
    const d = decide(b.get(k), l.get(k), r.get(k), newer);
    if (d.conflict) conflicts++;
    if (d.value !== undefined) list.push(d.value);
  }
  return { list, conflicts };
}

const byId = (x: { id: string }) => x.id;
const bySymbol = (x: { symbol: string }) => x.symbol;
const asRecord = <T extends { symbol: string }>(list: readonly T[]) =>
  Object.fromEntries(list.map((x) => [x.symbol, x])) as Record<string, T>;
const newerQuote = (l: Quote, r: Quote) => (Date.parse(r.asOf) > Date.parse(l.asOf) ? r : l);

function mergeSettings(b: SharedSettings, l: SharedSettings, r: SharedSettings): { settings: SharedSettings; conflicts: number } {
  let conflicts = 0;
  const field = <T>(x: T, y: T, z: T): T => {
    const d = decide(x, y, z);
    if (d.conflict) conflicts++;
    return d.value as T;
  };
  const [bp, lp, rp] = [b.projection, l.projection, r.projection];
  const settings: SharedSettings = {
    openingCashKRW: field(b.openingCashKRW, l.openingCashKRW, r.openingCashKRW),
    projection: {
      annualReturnPct: field(bp.annualReturnPct, lp.annualReturnPct, rp.annualReturnPct),
      years: field(bp.years, lp.years, rp.years),
      monthlyContributionKRW: field(bp.monthlyContributionKRW, lp.monthlyContributionKRW, rp.monthlyContributionKRW),
      base: field(bp.base, lp.base, rp.base),
    },
  };
  return { settings, conflicts };
}

const planKey = (e: Entry) => (e.plan ? `${e.plan.planId}|${e.plan.month}` : null);

/**
 * One record per plan and month, as appendEntry keeps it on one device: the one both sides
 * already shared, else this device's. Each record dropped is a conflict.
 */
function onePerPlanMonth(entries: Entry[], base: readonly Entry[], local: readonly Entry[]): { entries: Entry[]; dropped: number } {
  const rank = (e: Entry) => (base.some((x) => x.id === e.id) ? 0 : local.some((x) => x.id === e.id) ? 1 : 2);
  const keep = new Map<string, Entry>();
  for (const e of entries) {
    const k = planKey(e);
    if (k === null) continue;
    const held = keep.get(k);
    if (!held || rank(e) < rank(held)) keep.set(k, e);
  }
  const out = entries.filter((e) => {
    const k = planKey(e);
    return k === null || keep.get(k) === e;
  });
  return { entries: out, dropped: entries.length - out.length };
}

/** Everything a kept record points at. */
function usedRefs(s: Pick<SharedLedger, 'entries' | 'plans' | 'favorites'>) {
  const categories = new Set<string>();
  const tags = new Set<string>();
  const symbols = new Set<string>();
  for (const e of s.entries) {
    e.tagIds.forEach((t) => tags.add(t));
    if (e.kind === 'trade') symbols.add(e.symbol);
    else categories.add(e.categoryId);
  }
  for (const p of s.plans) {
    p.template.tagIds.forEach((t) => tags.add(t));
    if (p.template.kind === 'invest') symbols.add(p.template.symbol);
    else categories.add(p.template.categoryId);
  }
  for (const f of s.favorites) {
    f.template.tagIds.forEach((t) => tags.add(t));
    categories.add(f.template.categoryId);
  }
  return { categories, tags, symbols };
}

/** Adds back, from whichever side still has it, each record in `used` that the merge removed. */
function keepUsed<T>(list: T[], key: (x: T) => string, used: ReadonlySet<string>, ...sides: readonly (readonly T[])[]): T[] {
  const have = new Set(list.map(key));
  const out = [...list];
  for (const k of used) {
    if (have.has(k)) continue;
    const found = sides.map((xs) => xs.find((x) => key(x) === k)).find((x) => x !== undefined);
    if (found !== undefined) {
      out.push(found);
      have.add(k);
    }
  }
  return out;
}

export function mergeShared(base: SharedLedger, local: SharedLedger, remote: SharedLedger): MergeResult {
  const entries = mergeKeyed<Entry>(byId, base.entries, local.entries, remote.entries);
  const plans = mergeKeyed<RecurringPlan>(byId, base.plans, local.plans, remote.plans);
  const favorites = mergeKeyed<Favorite>(byId, base.favorites, local.favorites, remote.favorites);
  const categories = mergeKeyed<Category>(byId, base.categories, local.categories, remote.categories);
  const tags = mergeKeyed<Tag>(byId, base.tags, local.tags, remote.tags);
  const instruments = mergeKeyed<Instrument>(
    bySymbol,
    Object.values(base.instruments),
    Object.values(local.instruments),
    Object.values(remote.instruments),
  );
  const quotes = mergeKeyed<Quote>(
    bySymbol,
    Object.values(base.quotes),
    Object.values(local.quotes),
    Object.values(remote.quotes),
    newerQuote,
  );
  const settings = mergeSettings(base.settings, local.settings, remote.settings);
  const planMonths = onePerPlanMonth(entries.list, base.entries, local.entries);

  const kept = { entries: planMonths.entries, plans: plans.list, favorites: favorites.list };
  const used = usedRefs(kept);
  const merged: SharedLedger = {
    ...kept,
    categories: keepUsed(categories.list, byId, used.categories, local.categories, remote.categories),
    tags: keepUsed(tags.list, byId, used.tags, local.tags, remote.tags),
    instruments: asRecord(
      keepUsed(instruments.list, bySymbol, used.symbols, Object.values(local.instruments), Object.values(remote.instruments)),
    ),
    quotes: asRecord(quotes.list),
    settings: settings.settings,
  };
  const conflicts =
    entries.conflicts +
    plans.conflicts +
    favorites.conflicts +
    categories.conflicts +
    tags.conflicts +
    instruments.conflicts +
    quotes.conflicts +
    settings.conflicts +
    planMonths.dropped;
  return { merged, conflicts };
}

/** The same shared ledger, whatever the key order or array identity. */
export const sameShared = (a: SharedLedger, b: SharedLedger) => canonical(a) === canonical(b);
