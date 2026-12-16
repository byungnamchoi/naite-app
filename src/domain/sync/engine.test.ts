import { describe, expect, it } from 'vitest';

import { NAMES } from '../fixtures/names';
import { sampleData } from '../sample';
import { emptyLedgerData } from '../taxonomy';
import type { CategoryId, Entry, ISODate, LedgerData } from '../types';
import type { SyncDeps } from './engine';
import { changePassphrase, runSync, setUpKey, unlockKey } from './engine';
import type { DataKey } from './envelope';
import { Device, MemoryServer, testCrypto as crypto } from './fixtures/memory';
import { sameShared } from './merge';
import { sharedOf } from './shared';

const UID = 'user-a';
const PASS = '여름 바다 2026 소금빵';
const NOW = () => new Date('2026-12-16T00:00:00.000Z');

const expense = (id: string, amountKRW: number): Entry => ({
  id,
  kind: 'expense',
  date: '2026-12-10' as ISODate,
  amountKRW,
  categoryId: 'expense.food' as CategoryId,
  tagIds: [],
});

const withEntries = (d: LedgerData, f: (es: Entry[]) => Entry[]): LedgerData => ({ ...d, entries: f(d.entries) });
const ids = (d: Device) => d.data.entries.map((e) => e.id).sort();

async function setUp() {
  const server = new MemoryServer();
  const key = await setUpKey(server, PASS, UID, crypto);
  if (key === 'exists') throw new Error(key);
  const deps = (device: Device, dataKey: DataKey = key): SyncDeps => ({
    uid: UID,
    dataKey,
    server,
    device,
    ledger: device,
    crypto,
    names: NAMES,
    now: NOW,
  });
  return { server, key, deps };
}

describe('two devices', () => {
  it('end with both sets of offline changes, and a deletion stays deleted', async () => {
    const { deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1000), expense('b', 2000), expense('c', 3000)]));
    const tablet = new Device(emptyLedgerData(NAMES));
    expect(await runSync(deps(phone))).toEqual({ kind: 'synced', conflicts: 0, uploaded: true });
    expect(await runSync(deps(tablet))).toMatchObject({ kind: 'synced', uploaded: false });
    expect(ids(tablet)).toEqual(['a', 'b', 'c']);

    // Offline on both: the phone deletes c and adds p; the tablet edits b and adds t.
    phone.data = withEntries(phone.data, (es) => [...es.filter((e) => e.id !== 'c'), expense('p', 10)]);
    phone.data = { ...phone.data, settings: { ...phone.data.settings, openingCashKRW: 7_000_000 } };
    tablet.data = withEntries(tablet.data, (es) => [...es.map((e) => (e.id === 'b' ? expense('b', 2500) : e)), expense('t', 20)]);

    await runSync(deps(tablet));
    await runSync(deps(phone));
    await runSync(deps(tablet));

    expect(ids(phone)).toEqual(['a', 'b', 'p', 't']);
    expect(sameShared(sharedOf(phone.data), sharedOf(tablet.data))).toBe(true);
    expect(tablet.data.entries.find((e) => e.id === 'b')).toMatchObject({ amountKRW: 2500 });
    expect(tablet.data.settings.openingCashKRW).toBe(7_000_000);
  });

  it('keep what only describes each device', async () => {
    const { deps } = await setUp();
    const phone = new Device({
      ...emptyLedgerData(NAMES),
      settings: { ...emptyLedgerData(NAMES).settings, appLock: true, hideAmounts: true },
    });
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(phone));
    await runSync(deps(tablet));
    expect(tablet.data.settings).toMatchObject({ appLock: false, hideAmounts: false });
    expect(phone.data.settings).toMatchObject({ appLock: true, hideAmounts: true });
  });

  it('merge again when another device wrote between the read and the write', async () => {
    const { server, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(phone));
    await runSync(deps(tablet));
    phone.data = withEntries(phone.data, (es) => [...es, expense('p', 2)]);
    tablet.data = withEntries(tablet.data, (es) => [...es, expense('t', 3)]);
    server.beforeWrite = async () => {
      await runSync(deps(phone));
    };
    expect(await runSync(deps(tablet))).toMatchObject({ kind: 'synced', uploaded: true });
    await runSync(deps(phone));
    expect(ids(phone)).toEqual(['a', 'p', 't']);
    expect(ids(tablet)).toEqual(['a', 'p', 't']);
  });

  it('settle a write whose answer was lost, without writing it twice or undoing a later deletion', async () => {
    const { server, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(phone));
    await runSync(deps(tablet));

    phone.data = withEntries(phone.data, (es) => [...es, expense('p', 2)]);
    server.loseNextAnswer = true;
    expect(await runSync(deps(phone))).toEqual({ kind: 'failed', problem: 'offline' });
    expect(phone.journal).not.toBeNull();

    // Meanwhile the tablet gets p and deletes it again.
    await runSync(deps(tablet));
    tablet.data = withEntries(tablet.data, (es) => es.filter((e) => e.id !== 'p'));
    await runSync(deps(tablet));

    const writes = server.writes;
    expect(await runSync(deps(phone))).toMatchObject({ kind: 'synced', uploaded: false });
    expect(server.writes).toBe(writes);
    expect(phone.journal).toBeNull();
    expect(ids(phone)).toEqual(['a']);
  });

  it('recover when the app stopped after writing the ledger but before moving the base', async () => {
    const { deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(phone));
    tablet.crashBeforeBase = true;
    expect(await runSync(deps(tablet))).toEqual({ kind: 'failed', problem: 'server' });
    expect(ids(tablet)).toEqual(['a']);

    phone.data = withEntries(phone.data, (es) => [...es.map((e) => (e.id === 'a' ? expense('a', 9) : e)), expense('p', 2)]);
    await runSync(deps(phone));
    expect(await runSync(deps(tablet))).toEqual({ kind: 'synced', conflicts: 0, uploaded: false });
    expect(tablet.data.entries.find((e) => e.id === 'a')).toMatchObject({ amountKRW: 9 });
    expect(ids(tablet)).toEqual(['a', 'p']);
  });

  it('do nothing on a second run with nothing new', async () => {
    const { server, deps } = await setUp();
    const phone = new Device(sampleData('2026-12-16' as ISODate, NAMES));
    await runSync(deps(phone));
    const [writes, applies] = [server.writes, phone.applies];
    expect(await runSync(deps(phone))).toEqual({ kind: 'synced', conflicts: 0, uploaded: false });
    expect([server.writes, phone.applies]).toEqual([writes, applies]);
  });

  it('upload this device again when the server copy is gone, without deleting anything here', async () => {
    const { server, key, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    await runSync(deps(phone));
    server.head = null;
    server.chunks.clear();
    expect(await runSync(deps(phone, key))).toMatchObject({ kind: 'synced', uploaded: true });
    expect(server.head).not.toBeNull();
    expect(ids(phone)).toEqual(['a']);
  });
});

describe('the passphrase', () => {
  it('a wrong one fails cleanly and leaves the ledger alone', async () => {
    const { server } = await setUp();
    const tablet = new Device(sampleData('2026-12-16' as ISODate, NAMES));
    const before = tablet.data;
    expect(await unlockKey(server, '틀린 암호입니다', UID, crypto)).toBe('wrong');
    expect(tablet.data).toBe(before);
    expect(tablet.applies).toBe(0);
  });

  it('a second device that sets one after the first gets told to enter it instead', async () => {
    const { server } = await setUp();
    expect(await setUpKey(server, 'another passphrase', UID, crypto)).toBe('exists');
    expect(await unlockKey(server, PASS, UID, crypto)).not.toBe('wrong');
  });

  it('changing it keeps every device syncing with the key it holds, and a new device needs the new one', async () => {
    const { server, key, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    await runSync(deps(phone));
    expect(await changePassphrase(server, key, '새 암호 겨울 눈사람', UID, crypto)).toBe('ok');
    expect(await unlockKey(server, PASS, UID, crypto)).toBe('wrong');
    const unlocked = await unlockKey(server, '새 암호 겨울 눈사람', UID, crypto);
    expect(unlocked).toEqual(key);
    const tablet = new Device(emptyLedgerData(NAMES));
    expect(await runSync(deps(tablet, unlocked as DataKey))).toMatchObject({ kind: 'synced' });
    expect(ids(tablet)).toEqual(['a']);
  });

  it('a device holding a key from before the data was started over stops without touching its ledger', async () => {
    const { server, key, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    const tablet = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('t', 1)]));
    await runSync(deps(phone));
    await runSync(deps(tablet));
    // The phone forgot the passphrase: it deletes the server data and starts over.
    await server.deleteAll();
    const fresh = await setUpKey(server, '새로 시작하는 암호', UID, crypto);
    if (fresh === 'exists') throw new Error(fresh);
    phone.base = null;
    await runSync(deps(phone, fresh));
    const before = tablet.data;
    expect(await runSync(deps(tablet, key))).toEqual({ kind: 'failed', problem: 'other-key' });
    expect(tablet.data).toBe(before);
    // With the new passphrase, nothing of either device is lost.
    await runSync(deps(tablet, fresh));
    expect(ids(tablet)).toEqual(['a', 't']);
  });

  it('a device holding an old key writes nothing into data that was deleted or started over', async () => {
    const { server, key, deps } = await setUp();
    const tablet = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('t', 1)]));
    await runSync(deps(tablet));
    const writes = server.writes;
    // Deleted (the account, or the sync data) with nothing in its place yet.
    await server.deleteAll();
    expect(await runSync(deps(tablet, key))).toEqual({ kind: 'failed', problem: 'other-key' });
    // Started over with a new passphrase on another device, before that device's first sync.
    const fresh = await setUpKey(server, '새로 시작하는 암호', UID, crypto);
    if (fresh === 'exists') throw new Error(fresh);
    expect(await runSync(deps(tablet, key))).toEqual({ kind: 'failed', problem: 'other-key' });
    expect(server.writes).toBe(writes);
    expect(server.head).toBeNull();
    expect(ids(tablet)).toEqual(['t']);
  });
});

describe('a failure', () => {
  it('offline leaves the ledger and the server as they were', async () => {
    const { server, deps } = await setUp();
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1)]));
    server.offline = true;
    expect(await runSync(deps(phone))).toEqual({ kind: 'failed', problem: 'offline' });
    expect(server.head).toBeNull();
    expect(ids(phone)).toEqual(['a']);
  });
});
