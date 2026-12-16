// The part of the ledger that syncs between devices, and the boundary it crosses on the way in.
// Everything that describes the money syncs: records, plans, instruments, prices, categories,
// tags, favorites, the opening cash and the projection's assumptions. What describes one device
// stays on it: the app lock, 금액 숨기기, how the 기록 list folds, 환율 자동으로 받기 (and when it
// was chosen), the reference rates it received, and what the next new entry starts with.

import { LEDGER_VERSION, migrateLedger } from '../migrate';
import type { CategoryNames } from '../taxonomy';
import { emptyLedgerData } from '../taxonomy';
import type { LedgerData, Settings } from '../types';
import { parseLedgerData } from '../validate';

export type SharedSettings = Pick<Settings, 'openingCashKRW' | 'projection'>;

export type SharedLedger = Pick<LedgerData, 'entries' | 'plans' | 'instruments' | 'quotes' | 'categories' | 'tags' | 'favorites'> & {
  settings: SharedSettings;
};

export const sharedOf = (d: LedgerData): SharedLedger => ({
  entries: d.entries,
  plans: d.plans,
  instruments: d.instruments,
  quotes: d.quotes,
  categories: d.categories,
  tags: d.tags,
  favorites: d.favorites,
  settings: { openingCashKRW: d.settings.openingCashKRW, projection: d.settings.projection },
});

/** `device`'s ledger with the shared part replaced by `s`; the device's own fields stay. */
export const withShared = (device: LedgerData, s: SharedLedger): LedgerData => ({
  ...device,
  ...s,
  settings: { ...device.settings, ...s.settings },
});

/** What a ledger shares before anything is recorded: the built-in categories and default settings. */
export const emptyShared = (names: CategoryNames): SharedLedger => sharedOf(emptyLedgerData(names));

/**
 * `device` with `s` in place, through the app's own load boundary (parseLedgerData), so a merged
 * result keeps every invariant a loaded ledger has: built-in categories present, no dangling
 * category or tag, each id once. What the device keeps of its own is checked the same way.
 */
export const settle = (device: LedgerData, s: SharedLedger, names: CategoryNames): LedgerData =>
  parseLedgerData(withShared(device, s), names).data;

/** What the encrypted snapshot holds: the schema version of `data`, and `data`. */
export type SharedPayload = { ledgerVersion: number; data: SharedLedger };

export const sharedPayload = (s: SharedLedger): SharedPayload => ({ ledgerVersion: LEDGER_VERSION, data: s });

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * A decrypted payload from the server, or why it cannot be used. A snapshot written by a newer
 * app (a later ledger schema) is `newer`: this device must update before it may merge or write.
 * An older one is migrated like a stored blob. Rows that fail validation are dropped, as on load.
 */
export function parseSharedPayload(
  x: unknown,
  names: CategoryNames,
  now: Date,
): { ok: true; shared: SharedLedger } | { ok: false; problem: 'damaged' | 'newer' } {
  if (!isRec(x) || !isRec(x.data)) return { ok: false, problem: 'damaged' };
  const v = x.ledgerVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { ok: false, problem: 'damaged' };
  if (v > LEDGER_VERSION) return { ok: false, problem: 'newer' };
  const { data } = parseLedgerData(migrateLedger(x.data, v, names, now), names);
  return { ok: true, shared: sharedOf(data) };
}
