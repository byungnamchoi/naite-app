// One sync run, and the account-key steps, over interfaces: the server (src/services/sync), the
// device's own sync state, and the ledger. No framework, no network of its own, so the tests run
// it against an in-memory server and two simulated devices.
//
// The device keeps a base: the server snapshot (generation and shared ledger) it last agreed
// with. A run reads the server's head, merges base, this device and the server three ways
// (merge.ts), and writes the result as a new generation when it differs from the server's, with
// a precondition on the head the merge read. Losing that race means reading and merging again.
//
// Crashes and lost answers: before the device's ledger or base changes, the generation it is
// moving to goes into a journal. The ledger is updated and on disk before the base moves, and
// the journal is cleared last. A run that finds a journal settles it first: the generation is on
// the server (the head is it or lists it in its history), so the device applies it again, which
// changes nothing if it was already applied; otherwise the write never landed and the journal is
// dropped. Every step reads what exists and converges, so a run can stop anywhere and be rerun.

import type { BackupCrypto } from '../backup';
import type { CategoryNames } from '../taxonomy';
import type { LedgerData } from '../types';
import type { DataKey, Gen, HeadEnvelope, KeyEnvelope, KeyId, Sealed } from './envelope';
import { createKey, newGen, openKey, openSnapshot, rewrapKey, sealSnapshot } from './envelope';
import { mergeShared, sameShared } from './merge';
import type { SharedLedger } from './shared';
import { emptyShared, settle, sharedOf } from './shared';

/**
 * Why a run or a step stopped. `offline`: no answer from the network. `auth`: the session is no
 * longer valid (sign in again). `other-key`: the server's data is sealed with a data key this
 * device does not hold (the passphrase was set anew on another device). `newer`: written by a
 * newer app. `damaged`: the server's data does not open. `too-large`: the ledger does not fit
 * one snapshot. `busy`: other devices kept writing. `server`: any other refusal.
 */
export type SyncProblem = 'offline' | 'auth' | 'other-key' | 'newer' | 'damaged' | 'too-large' | 'busy' | 'server';

/** What the server client throws; anything else it throws counts as `server`. */
export class SyncFailure extends Error {
  // A plain field, not a parameter property: scripts load this file with Node's type stripping.
  readonly problem: SyncProblem;
  constructor(problem: SyncProblem) {
    super(problem);
    this.problem = problem;
  }
}

export type Versioned<T> = { value: T; updateTime: string };

/** One account's documents on the server, already signed in. */
export interface SyncServer {
  readKey(): Promise<Versioned<KeyEnvelope> | null>;
  /** `expected`: the updateTime read, or null when there must be no key document yet. */
  writeKey(envelope: KeyEnvelope, expected: string | null): Promise<'ok' | 'conflict'>;
  readHead(): Promise<Versioned<HeadEnvelope> | null>;
  /** The head's chunks in order, or null when one is gone (a newer generation replaced them). */
  readChunks(head: HeadEnvelope): Promise<Uint8Array[] | null>;
  /** Writes the new head and chunks and deletes `expected`'s chunks, all or nothing, if the head is still `expected`. */
  writeSnapshot(sealed: Sealed, expected: Versioned<HeadEnvelope> | null): Promise<'ok' | 'conflict'>;
  /** Deletes every document of the account. Deleting what is already gone is not an error. */
  deleteAll(): Promise<void>;
}

/** The server snapshot this device agreed with last. */
export type SyncBase = { gen: Gen; keyId: KeyId; shared: SharedLedger };
/** A generation the device is moving to. `confirmed`: known to be on the server. */
export type SyncJournal = SyncBase & { confirmed: boolean };

export interface DeviceSyncState {
  readBase(): Promise<SyncBase | null>;
  writeBase(base: SyncBase): Promise<void>;
  readJournal(): Promise<SyncJournal | null>;
  writeJournal(journal: SyncJournal | null): Promise<void>;
}

export interface LocalLedger {
  read(): LedgerData;
  /** Replaces the ledger with `next(current)` in one step; resolves once it is written to disk. */
  apply(next: (current: LedgerData) => LedgerData): Promise<void>;
}

export type SyncDeps = {
  uid: string;
  dataKey: DataKey;
  server: SyncServer;
  device: DeviceSyncState;
  ledger: LocalLedger;
  crypto: BackupCrypto;
  names: CategoryNames;
  now: () => Date;
};

export type SyncOutcome = { kind: 'synced'; conflicts: number; uploaded: boolean } | { kind: 'failed'; problem: SyncProblem };

const MAX_ATTEMPTS = 4;

const problemOf = (e: unknown): SyncProblem => (e instanceof SyncFailure ? e.problem : 'server');

export async function runSync(d: SyncDeps): Promise<SyncOutcome> {
  try {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const outcome = await attemptSync(d);
      if (outcome !== 'again') return outcome;
    }
    return { kind: 'failed', problem: 'busy' };
  } catch (e) {
    return { kind: 'failed', problem: problemOf(e) };
  }
}

/** Puts `target` in place on the device: the ledger first (merged with what changed here since), then the base. */
async function settleJournal(d: SyncDeps, base: SyncBase | null, target: SyncJournal): Promise<SyncBase> {
  const from = base?.shared ?? emptyShared(d.names);
  await d.ledger.apply((current) => settle(current, mergeShared(from, sharedOf(current), target.shared).merged, d.names));
  const next: SyncBase = { gen: target.gen, keyId: target.keyId, shared: target.shared };
  await d.device.writeBase(next);
  await d.device.writeJournal(null);
  return next;
}

async function attemptSync(d: SyncDeps): Promise<SyncOutcome | 'again'> {
  const head = await d.server.readHead();
  if (head && head.value.keyId !== d.dataKey.keyId) return { kind: 'failed', problem: 'other-key' };
  // No snapshot yet: write one only while the account's key is still the one this device holds,
  // so a device left with an old key cannot seed data that was just deleted or started over.
  if (!head) {
    const key = await d.server.readKey();
    if (key?.value.keyId !== d.dataKey.keyId) return { kind: 'failed', problem: 'other-key' };
  }

  // A base from another data key belongs to sync data that was started over: merge as a first sync.
  let base = await d.device.readBase();
  if (base && base.keyId !== d.dataKey.keyId) base = null;

  const journal = await d.device.readJournal();
  if (journal) {
    const onServer =
      journal.keyId === d.dataKey.keyId &&
      (journal.confirmed || (head !== null && (head.value.gen === journal.gen || head.value.history.includes(journal.gen))));
    if (onServer) base = await settleJournal(d, base, journal);
    else await d.device.writeJournal(null);
  }

  let remote: SharedLedger | null = null;
  if (head && base?.gen === head.value.gen) remote = base.shared;
  else if (head) {
    const chunks = await d.server.readChunks(head.value);
    if (!chunks) return 'again';
    const opened = await openSnapshot(head.value, chunks, d.dataKey, d.uid, d.names, d.now(), d.crypto);
    if (!opened.ok) return { kind: 'failed', problem: opened.problem };
    remote = opened.shared;
  }

  const current = d.ledger.read();
  const local = sharedOf(current);
  // No snapshot on the server (the first device, or the data was deleted): this device's ledger is the first one.
  const { merged, conflicts } = remote ? mergeShared(base?.shared ?? emptyShared(d.names), local, remote) : { merged: local, conflicts: 0 };
  const target = sharedOf(settle(current, merged, d.names));

  if (head && remote && sameShared(target, remote)) {
    const behind = base?.gen !== head.value.gen || !sameShared(target, local);
    if (behind) {
      const journalled: SyncJournal = { gen: head.value.gen, keyId: d.dataKey.keyId, shared: remote, confirmed: true };
      await d.device.writeJournal(journalled);
      await settleJournal(d, base, journalled);
    }
    return { kind: 'synced', conflicts, uploaded: false };
  }

  const gen = newGen(d.crypto);
  const sealed = await sealSnapshot(target, gen, d.dataKey, d.uid, head?.value ?? null, d.crypto);
  if (sealed === 'too-large') return { kind: 'failed', problem: 'too-large' };
  const journalled: SyncJournal = { gen, keyId: d.dataKey.keyId, shared: target, confirmed: false };
  await d.device.writeJournal(journalled);
  // A lost answer throws here and leaves the journal for the next run to settle.
  const written = await d.server.writeSnapshot(sealed, head);
  if (written === 'conflict') {
    await d.device.writeJournal(null);
    return 'again';
  }
  await settleJournal(d, base, { ...journalled, confirmed: true });
  return { kind: 'synced', conflicts, uploaded: true };
}

// ---- the account's data key ----

export type KeyStatus = { kind: 'none' } | { kind: 'present'; keyId: KeyId };

/** Whether the account already has a key document (another device set the passphrase). */
export async function keyStatus(server: SyncServer): Promise<KeyStatus> {
  const key = await server.readKey();
  return key ? { kind: 'present', keyId: key.value.keyId } : { kind: 'none' };
}

/**
 * The first passphrase for the account: a new data key, sealed with it. 'exists': another device
 * set one first; nothing was written, and this device must enter that one.
 */
export async function setUpKey(server: SyncServer, passphrase: string, uid: string, crypto: BackupCrypto): Promise<DataKey | 'exists'> {
  const { envelope, dataKey } = await createKey(passphrase, uid, crypto);
  return (await server.writeKey(envelope, null)) === 'ok' ? dataKey : 'exists';
}

/** The data key from the account's key document. 'wrong': the passphrase does not open it. */
export async function unlockKey(
  server: SyncServer,
  passphrase: string,
  uid: string,
  crypto: BackupCrypto,
): Promise<DataKey | 'wrong' | 'missing'> {
  const key = await server.readKey();
  if (!key) return 'missing';
  return (await openKey(key.value, passphrase, uid, crypto)) ?? 'wrong';
}

/**
 * Seals the data key this device holds with a new passphrase. Other devices keep syncing with
 * the key they hold; a new device needs the new passphrase. 'other-key': the account's key is no
 * longer the one this device holds.
 */
export async function changePassphrase(
  server: SyncServer,
  dataKey: DataKey,
  passphrase: string,
  uid: string,
  crypto: BackupCrypto,
): Promise<'ok' | 'other-key'> {
  const envelope = await rewrapKey(dataKey, passphrase, uid, crypto);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const key = await server.readKey();
    if (!key || key.value.keyId !== dataKey.keyId) return 'other-key';
    if ((await server.writeKey(envelope, key.updateTime)) === 'ok') return 'ok';
  }
  throw new SyncFailure('busy');
}
