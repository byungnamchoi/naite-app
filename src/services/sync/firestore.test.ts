import { describe, expect, it } from 'vitest';

import { NAMES } from '@/domain/fixtures/names';
import { sampleData } from '@/domain/sample';
import type { SyncDeps } from '@/domain/sync/engine';
import { runSync, setUpKey, SyncFailure, unlockKey } from '@/domain/sync/engine';
import type { DataKey } from '@/domain/sync/envelope';
import { createKey, newGen, parseHeadEnvelope, parseKeyEnvelope, sealSnapshot } from '@/domain/sync/envelope';
import { Device, testCrypto as crypto } from '@/domain/sync/fixtures/memory';
import { sameShared } from '@/domain/sync/merge';
import { sharedOf } from '@/domain/sync/shared';
import { emptyLedgerData } from '@/domain/taxonomy';
import type { CategoryId, Entry, ISODate, LedgerData } from '@/domain/types';

import { firebaseAuth } from './auth';
import { endpointsFor } from './endpoints';
import { decodeDocument, decodeValue, encodeFields, firestoreServer } from './firestore';
import { FakeFirebase } from './fixtures/fake-firebase';
import { sessionTokens } from './session';

const NOW = () => new Date('2026-12-16T00:00:00.000Z');
const PASS = '여름 바다 2026 소금빵';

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

/** One Firebase stand-in, and a way to sign in to it as a device would. */
function world() {
  const fake = new FakeFirebase();
  const ep = endpointsFor({
    apiKey: fake.apiKey,
    projectId: fake.projectId,
    location: 'asia-northeast3',
    emulator: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' },
  });
  const send = fake.transport();
  const auth = firebaseAuth(ep, send);
  const signIn = async (email: string, password: string, create = false) => {
    const session = await (create ? auth.signUp(email, password) : auth.signIn(email, password));
    const tokens = sessionTokens(auth, session, () => undefined);
    return { uid: session.uid, tokens, server: firestoreServer(ep, session.uid, tokens.token, send) };
  };
  return { fake, ep, send, auth, signIn };
}

describe('Firestore values', () => {
  it('round-trips the key and head documents through the REST encoding', async () => {
    const { envelope } = await createKey(PASS, 'uid-1', crypto, 100_000);
    const encoded = encodeFields({ ...envelope });
    expect(encoded.iterations).toEqual({ integerValue: '100000' });
    expect(encoded.salt).toEqual({ bytesValue: expect.stringMatching(/^[A-Za-z0-9+/]+=*$/) });
    const doc = decodeDocument({ name: 'x', fields: JSON.parse(JSON.stringify(encoded)), updateTime: '2026-12-16T00:00:00.000001Z' });
    expect(doc && parseKeyEnvelope(doc.fields)).toEqual({ ok: true, value: envelope });

    const sealed = await sealSnapshot(
      sharedOf(emptyLedgerData(NAMES)),
      newGen(crypto),
      { keyId: envelope.keyId, key: new Uint8Array(32) },
      'uid-1',
      null,
      crypto,
    );
    if (sealed === 'too-large') throw new Error(sealed);
    const head = decodeDocument({ fields: JSON.parse(JSON.stringify(encodeFields({ ...sealed.head }))), updateTime: 't' });
    expect(head && parseHeadEnvelope(head.fields)).toEqual({ ok: true, value: sealed.head });
  });

  it('reads an empty history, and refuses kinds and sizes it does not write', () => {
    expect(decodeValue({ arrayValue: {} })).toEqual([]);
    expect(decodeValue({ integerValue: '9007199254740993' })).toBeTypeOf('symbol');
    expect(decodeValue({ doubleValue: 1.5 })).toBeTypeOf('symbol');
    expect(decodeValue({ bytesValue: '***' })).toBeTypeOf('symbol');
    expect(decodeValue({ mapValue: { fields: {} } })).toBeTypeOf('symbol');
    expect(decodeDocument({ fields: {} })).toBeNull();
  });
});

describe('the Firestore client', () => {
  it('writes the key document once, then only over the version it read', async () => {
    const { signIn } = world();
    const { uid, server } = await signIn('a@example.com', 'password-1', true);
    expect(await server.readKey()).toBeNull();
    const first = await createKey(PASS, uid, crypto, 100_000);
    expect(await server.writeKey(first.envelope, null)).toBe('ok');
    expect(await server.writeKey((await createKey('other', uid, crypto, 100_000)).envelope, null)).toBe('conflict');
    const read = await server.readKey();
    expect(read?.value).toEqual(first.envelope);
    expect(await server.writeKey(first.envelope, 'not-the-version-read')).toBe('conflict');
    expect(await server.writeKey(first.envelope, read?.updateTime ?? '')).toBe('ok');
  });

  it('reaches only the signed-in account’s documents', async () => {
    const { signIn, ep, send } = world();
    const a = await signIn('a@example.com', 'password-1', true);
    const b = await signIn('b@example.com', 'password-2', true);
    const intruder = firestoreServer(ep, a.uid, b.tokens.token, send);
    await expect(intruder.readKey()).rejects.toEqual(new SyncFailure('server'));
    expect(() => firestoreServer(ep, '../other', a.tokens.token, send)).toThrow(SyncFailure);
  });

  it('refreshes an expired ID token once and carries on; an ended session is `auth`', async () => {
    const { fake, signIn, auth } = world();
    const a = await signIn('a@example.com', 'password-1', true);
    fake.expireIdTokens();
    expect(await a.server.readHead()).toBeNull();
    // The account deleted from another device: the refresh token stops working.
    const other = await auth.signIn('a@example.com', 'password-1');
    await auth.deleteAccount(other.idToken);
    fake.expireIdTokens();
    await expect(a.server.readHead()).rejects.toEqual(new SyncFailure('auth'));
  });

  it('deletes every document of the account, and deleting again is not an error', async () => {
    const { fake, signIn } = world();
    const a = await signIn('a@example.com', 'password-1', true);
    const b = await signIn('b@example.com', 'password-2', true);
    for (const s of [a, b]) {
      const key = await setUpKey(s.server, PASS, s.uid, crypto);
      if (key === 'exists') throw new Error(key);
      await runSync(deps(s, key, new Device(sampleData('2026-12-16' as ISODate, NAMES))));
    }
    const mine = (uid: string) => [...fake.docs.keys()].filter((n) => n.includes(`/users/${uid}/`));
    expect(mine(a.uid).length).toBeGreaterThanOrEqual(3);
    await a.server.deleteAll();
    expect(mine(a.uid)).toEqual([]);
    expect(mine(b.uid).length).toBeGreaterThanOrEqual(3);
    await expect(a.server.deleteAll()).resolves.toBeUndefined();
  });
});

function deps(s: { uid: string; server: SyncDeps['server'] }, dataKey: DataKey, device: Device): SyncDeps {
  return { uid: s.uid, dataKey, server: s.server, device, ledger: device, crypto, names: NAMES, now: NOW };
}

describe('two devices through the REST clients', () => {
  it('converge after offline edits on both and a deletion, and the deletion stays deleted', async () => {
    const { signIn, fake } = world();
    const first = await signIn('a@example.com', 'password-1', true);
    const key = await setUpKey(first.server, PASS, first.uid, crypto);
    if (key === 'exists') throw new Error(key);
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1000), expense('b', 2000), expense('c', 3000)]));
    await runSync(deps(first, key, phone));

    // The tablet signs in and enters the passphrase.
    const second = await signIn('a@example.com', 'password-1');
    expect(await unlockKey(second.server, '틀린 암호', second.uid, crypto)).toBe('wrong');
    const unlocked = await unlockKey(second.server, PASS, second.uid, crypto);
    if (unlocked === 'wrong' || unlocked === 'missing') throw new Error(unlocked);
    const tablet = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('t0', 5)]));
    await runSync(deps(second, unlocked, tablet));
    expect(ids(tablet)).toEqual(['a', 'b', 'c', 't0']);

    // Both offline: the phone deletes c and edits a; the tablet deletes t0, edits b and adds t.
    phone.data = withEntries(phone.data, (es) => es.filter((e) => e.id !== 'c').map((e) => (e.id === 'a' ? expense('a', 1100) : e)));
    tablet.data = withEntries(tablet.data, (es) => [
      ...es.filter((e) => e.id !== 't0').map((e) => (e.id === 'b' ? expense('b', 2500) : e)),
      expense('t', 20),
    ]);
    for (const [s, d, k] of [
      [first, phone, key],
      [second, tablet, unlocked],
      [first, phone, key],
    ] as const)
      expect(await runSync(deps(s, k, d))).toMatchObject({ kind: 'synced' });

    expect(ids(phone)).toEqual(['a', 'b', 't']);
    expect(sameShared(sharedOf(phone.data), sharedOf(tablet.data))).toBe(true);
    expect(phone.data.entries.find((e) => e.id === 'a')).toMatchObject({ amountKRW: 1100 });
    expect(phone.data.entries.find((e) => e.id === 'b')).toMatchObject({ amountKRW: 2500 });

    // Nothing on the server is readable as records: only random ids, sizes and ciphertext.
    const stored = JSON.stringify([...fake.docs.values()]);
    expect(stored).not.toMatch(/expense\.food|amountKRW|1100|2500/);
  });

  it('carries a ledger larger than one document in several chunks, and a no-op run costs one read', async () => {
    const { signIn, fake } = world();
    const s = await signIn('a@example.com', 'password-1', true);
    const key = await setUpKey(s.server, PASS, s.uid, crypto);
    if (key === 'exists') throw new Error(key);
    const big = withEntries(emptyLedgerData(NAMES), () =>
      Array.from({ length: 9000 }, (_, i) => ({ ...expense(`e${i}`, i + 1), memo: `점심 ${i} `.repeat(8).slice(0, 60) })),
    );
    const phone = new Device(big);
    expect(await runSync(deps(s, key, phone))).toMatchObject({ kind: 'synced', uploaded: true });
    const chunks = [...fake.docs.keys()].filter((n) => n.includes('/chunks/'));
    expect(chunks.length).toBeGreaterThan(1);
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(s, key, tablet));
    expect(tablet.data.entries).toHaveLength(9000);

    fake.log = [];
    expect(await runSync(deps(s, key, phone))).toMatchObject({ kind: 'synced', uploaded: false });
    expect(fake.log).toEqual([`GET /v1/projects/${fake.projectId}/databases/(default)/documents/users/${s.uid}/sync/head`]);
  });
});
