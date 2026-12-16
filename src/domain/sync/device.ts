// What a device keeps about sync beside its ledger, as text for storage: the base (the server
// snapshot it last agreed with) and the journal (a generation it is moving to). Both hold a copy
// of the shared ledger, so they are stored like the ledger itself (encrypted on iOS and Android,
// src/services/sync/device-state.ts). Reading is a boundary like any other: a record that does not
// parse is treated as absent, which makes the next run merge as a first sync (nothing is deleted
// on either side).

import type { CategoryNames } from '../taxonomy';
import type { SyncBase, SyncJournal } from './engine';
import type { Gen, KeyId } from './envelope';
import { isSyncId } from './envelope';
import { parseSharedPayload, sharedPayload } from './shared';

export const DEVICE_RECORD_VERSION = 1;

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

export const encodeBase = (b: SyncBase): string =>
  JSON.stringify({ v: DEVICE_RECORD_VERSION, gen: b.gen, keyId: b.keyId, payload: sharedPayload(b.shared) });

export const encodeJournal = (j: SyncJournal): string =>
  JSON.stringify({ v: DEVICE_RECORD_VERSION, gen: j.gen, keyId: j.keyId, confirmed: j.confirmed, payload: sharedPayload(j.shared) });

function decode(text: string | null, names: CategoryNames, now: Date): (SyncBase & { rec: Rec }) | null {
  if (text === null) return null;
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRec(x) || x.v !== DEVICE_RECORD_VERSION || !isSyncId(x.gen) || !isSyncId(x.keyId)) return null;
  const parsed = parseSharedPayload(x.payload, names, now);
  return parsed.ok ? { gen: x.gen as Gen, keyId: x.keyId as KeyId, shared: parsed.shared, rec: x } : null;
}

export function decodeBase(text: string | null, names: CategoryNames, now: Date): SyncBase | null {
  const d = decode(text, names, now);
  return d && { gen: d.gen, keyId: d.keyId, shared: d.shared };
}

export function decodeJournal(text: string | null, names: CategoryNames, now: Date): SyncJournal | null {
  const d = decode(text, names, now);
  return d && typeof d.rec.confirmed === 'boolean' ? { gen: d.gen, keyId: d.keyId, shared: d.shared, confirmed: d.rec.confirmed } : null;
}
