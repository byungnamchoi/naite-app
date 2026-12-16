// The Firestore client and firestore.rules against the real Cloud Firestore emulator. Skipped
// unless NAITE_FIRESTORE_EMULATOR names a running one (host:port) started with the rules:
//
//   java -Duser.language=en -jar ~/.cache/firebase/emulators/cloud-firestore-emulator-v*.jar \
//     --host 127.0.0.1 --port 8188 --rules "$PWD/firestore.rules" --project_id demo-naite
//
// (-Duser.language=en: in a Korean locale the emulator cannot print a rules warning and refuses
// every request instead.)
//   NAITE_FIRESTORE_EMULATOR=127.0.0.1:8188 npx vitest run src/services/sync/firestore.emulator.test.ts
//
// The emulator accepts unsigned ID tokens, so these tests sign in as any uid without Firebase
// Authentication; the rules see request.auth.uid as they would in production.

import { describe, expect, it } from 'vitest';

import { toBase64, utf8Encode } from '@/domain/bytes';
import { NAMES } from '@/domain/fixtures/names';
import type { SyncDeps } from '@/domain/sync/engine';
import { runSync, setUpKey, SyncFailure, unlockKey } from '@/domain/sync/engine';
import type { DataKey } from '@/domain/sync/envelope';
import { Device, testCrypto as crypto } from '@/domain/sync/fixtures/memory';
import { sameShared } from '@/domain/sync/merge';
import { sharedOf } from '@/domain/sync/shared';
import { emptyLedgerData } from '@/domain/taxonomy';
import type { CategoryId, Entry, ISODate, LedgerData } from '@/domain/types';

import { endpointsFor } from './endpoints';
import { encodeFields, firestoreServer } from './firestore';
import { fetchTransport } from './http';

const HOST = process.env.NAITE_FIRESTORE_EMULATOR ?? '';
const PROJECT = 'demo-naite';
const PASS = '여름 바다 2026 소금빵';
const NOW = () => new Date();

const b64url = (s: string) => toBase64(utf8Encode(s)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
/** An unsigned ID token, which only the emulator accepts. */
const tokenFor = (uid: string) => {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email: `${uid}@example.com`,
    email_verified: false,
    firebase: { identities: { email: [`${uid}@example.com`] }, sign_in_provider: 'password' },
  };
  return `${b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${b64url(JSON.stringify(payload))}.`;
};

const ep = endpointsFor({
  apiKey: 'unused',
  projectId: PROJECT,
  location: 'asia-northeast3',
  emulator: { auth: '127.0.0.1:1', firestore: HOST },
});
const send = fetchTransport(ep.plainHosts);
const run = Math.random().toString(36).slice(2, 8);
const uidOf = (name: string) => `${name}${run}`;
const serverAs = (uid: string, token = tokenFor(uid)) => firestoreServer(ep, uid, async () => token, send);
const docUrl = (path: string) => `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`;
const raw = async (method: 'GET' | 'POST', url: string, token: string | null, body?: unknown) => {
  const res = await fetch(url, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json().catch(() => null)) as { error?: { status?: string } } | null };
};
const commitAs = (uid: string, writes: unknown[]) =>
  raw('POST', `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents:commit`, tokenFor(uid), { writes });
const name = (path: string) => `projects/${PROJECT}/databases/(default)/documents/${path}`;

const expense = (id: string, amountKRW: number): Entry => ({
  id,
  kind: 'expense',
  date: '2026-12-10' as ISODate,
  amountKRW,
  categoryId: 'expense.food' as CategoryId,
  tagIds: [],
});
const withEntries = (d: LedgerData, f: (es: Entry[]) => Entry[]): LedgerData => ({ ...d, entries: f(d.entries) });
const deps = (uid: string, dataKey: DataKey, device: Device): SyncDeps => ({
  uid,
  dataKey,
  server: serverAs(uid),
  device,
  ledger: device,
  crypto,
  names: NAMES,
  now: NOW,
});

describe.skipIf(!HOST)('against the Firestore emulator with firestore.rules', () => {
  it('two devices converge after offline edits and a deletion; the server holds only ciphertext', async () => {
    const uid = uidOf('a');
    const key = await setUpKey(serverAs(uid), PASS, uid, crypto);
    if (key === 'exists') throw new Error(key);
    expect(await setUpKey(serverAs(uid), 'another', uid, crypto)).toBe('exists');
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('a', 1000), expense('b', 2000), expense('c', 3000)]));
    expect(await runSync(deps(uid, key, phone))).toMatchObject({ kind: 'synced', uploaded: true });
    expect(await unlockKey(serverAs(uid), '틀린 암호', uid, crypto)).toBe('wrong');
    const unlocked = await unlockKey(serverAs(uid), PASS, uid, crypto);
    if (unlocked === 'wrong' || unlocked === 'missing') throw new Error(unlocked);
    const tablet = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('t0', 5)]));
    await runSync(deps(uid, unlocked, tablet));

    phone.data = withEntries(phone.data, (es) => es.filter((e) => e.id !== 'c'));
    tablet.data = withEntries(tablet.data, (es) => [...es.map((e) => (e.id === 'b' ? expense('b', 2500) : e)), expense('t', 20)]);
    await runSync(deps(uid, unlocked, tablet));
    await runSync(deps(uid, key, phone));
    await runSync(deps(uid, unlocked, tablet));
    expect(phone.data.entries.map((e) => e.id).sort()).toEqual(['a', 'b', 't', 't0']);
    expect(sameShared(sharedOf(phone.data), sharedOf(tablet.data))).toBe(true);

    const head = await raw('GET', docUrl(`users/${uid}/sync/head`), tokenFor(uid));
    expect(JSON.stringify(head.json)).not.toMatch(/amountKRW|expense/);
  });

  it('loses a write race cleanly: the second writer gets a conflict, not an overwrite', async () => {
    const uid = uidOf('race');
    const key = await setUpKey(serverAs(uid), PASS, uid, crypto);
    if (key === 'exists') throw new Error(key);
    const one = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('one', 1)]));
    const two = new Device(withEntries(emptyLedgerData(NAMES), () => [expense('two', 2)]));
    await Promise.all([runSync(deps(uid, key, one)), runSync(deps(uid, key, two))]);
    await runSync(deps(uid, key, one));
    expect(one.data.entries.map((e) => e.id).sort()).toEqual(['one', 'two']);
    const head = await serverAs(uid).readHead();
    if (!head) throw new Error('no head');
    // A write that read an older head: refused by the precondition, the head is unchanged.
    const stale = await serverAs(uid).writeSnapshot(
      { head: head.value, chunks: [] },
      { ...head, updateTime: '2020-01-01T00:00:00.000000Z' },
    );
    expect((await serverAs(uid).readHead())?.updateTime).toBe(head.updateTime);
    expect(stale).toBe('conflict');
  });

  it('carries a ledger larger than one document in several chunks, and replaces them on the next write', async () => {
    const uid = uidOf('big');
    const key = await setUpKey(serverAs(uid), PASS, uid, crypto);
    if (key === 'exists') throw new Error(key);
    const many = Array.from({ length: 9000 }, (_, i) => ({ ...expense(`e${i}`, i + 1), memo: `점심 ${i} `.repeat(8).slice(0, 60) }));
    const phone = new Device(withEntries(emptyLedgerData(NAMES), () => many));
    expect(await runSync(deps(uid, key, phone))).toMatchObject({ kind: 'synced', uploaded: true });
    const listChunks = async () => {
      const r = await raw('GET', `${docUrl(`users/${uid}/chunks`)}?mask.fieldPaths=none`, tokenFor(uid));
      return ((r.json as { documents?: { name: string }[] } | null)?.documents ?? []).map((d) => d.name.split('/').pop());
    };
    const first = await listChunks();
    expect(first.length).toBeGreaterThan(1);
    const tablet = new Device(emptyLedgerData(NAMES));
    await runSync(deps(uid, key, tablet));
    expect(tablet.data.entries).toHaveLength(9000);
    // The next generation's chunks replace the old ones in the same commit.
    phone.data = withEntries(phone.data, (es) => es.slice(1));
    await runSync(deps(uid, key, phone));
    const second = await listChunks();
    expect(second.length).toBeGreaterThan(1);
    expect(second.filter((c) => first.includes(c))).toEqual([]);
  });

  it('lets an account reach only its own documents', async () => {
    const a = uidOf('owner');
    const b = uidOf('other');
    const key = await setUpKey(serverAs(a), PASS, a, crypto);
    if (key === 'exists') throw new Error(key);
    await runSync(deps(a, key, new Device(withEntries(emptyLedgerData(NAMES), () => [expense('x', 1)]))));
    await expect(serverAs(a, tokenFor(b)).readKey()).rejects.toEqual(new SyncFailure('server'));
    expect((await raw('GET', docUrl(`users/${a}/sync/key`), null)).status).toBe(403);
    expect((await raw('GET', docUrl(`users/${a}/chunks`), tokenFor(b))).status).toBe(403);
    expect((await commitAs(b, [{ delete: name(`users/${a}/sync/head`) }])).status).toBe(403);
    expect((await commitAs(b, [{ update: { name: name(`users/${b}/notes/x`), fields: {} } }])).status).toBe(403);
    await serverAs(a).deleteAll();
    expect((await raw('GET', docUrl(`users/${a}/sync/head`), tokenFor(a))).status).toBe(404);
    expect((await raw('GET', `${docUrl(`users/${a}/chunks`)}?mask.fieldPaths=none`, tokenFor(a))).json).toEqual({});
  });

  it('refuses documents of another shape or size', async () => {
    const uid = uidOf('shape');
    const id = 'AAAAAAAAAAAAAAAAAAAAAA';
    const bytes = (n: number) => new Uint8Array(n);
    const head = { v: 1, gen: id, keyId: id, nonce: bytes(12), size: 100, chunks: 1, history: [] as string[] };
    const key = { v: 1, keyId: id, kdf: 'PBKDF2-HMAC-SHA256', iterations: 600_000, salt: bytes(16), nonce: bytes(12), wrapped: bytes(48) };
    const put = (path: string, fields: Record<string, unknown>) =>
      commitAs(uid, [{ update: { name: name(`users/${uid}/${path}`), fields } }]);
    expect((await put('sync/head', encodeFields(head))).status).toBe(200);
    expect((await put('sync/head', encodeFields({ ...head, history: Array.from({ length: 16 }, () => id) }))).status).toBe(200);
    expect((await put('sync/key', encodeFields(key))).status).toBe(200);
    expect((await put('chunks/AAAAAAAAAAAAAAAAAAAAAA-0', encodeFields({ data: bytes(900_000) }))).status).toBe(200);
    for (const [label, path, fields] of [
      ['an extra field', 'sync/head', { ...encodeFields(head), memo: { stringValue: 'x' } }],
      ['a missing field', 'sync/head', (({ history: _history, ...rest }) => encodeFields(rest))(head)],
      ['history that is not ids', 'sync/head', encodeFields({ ...head, history: [id, 'free text kept on the server'] })],
      ['history past 16', 'sync/head', encodeFields({ ...head, history: Array.from({ length: 17 }, () => id) })],
      ['too many chunks', 'sync/head', encodeFields({ ...head, chunks: 8 })],
      ['a size past its chunks', 'sync/head', encodeFields({ ...head, size: 900_001 })],
      ['a string id with other characters', 'sync/head', encodeFields({ ...head, gen: 'not/an/id/at/all/xxxxx' })],
      ['a short salt', 'sync/key', encodeFields({ ...key, salt: bytes(8) })],
      ['too few rounds', 'sync/key', encodeFields({ ...key, iterations: 1000 })],
      ['a chunk over 900,000 bytes', 'chunks/AAAAAAAAAAAAAAAAAAAAAA-1', encodeFields({ data: bytes(900_001) })],
      ['a chunk with another id', 'chunks/readable-notes', encodeFields({ data: bytes(10) })],
      ['a chunk that is text', 'chunks/AAAAAAAAAAAAAAAAAAAAAA-2', { data: { stringValue: 'plain text records' } }],
      ['changing a chunk', 'chunks/AAAAAAAAAAAAAAAAAAAAAA-0', encodeFields({ data: bytes(10) })],
      ['another sync document', 'sync/notes', encodeFields({ v: 1 })],
    ] as const) {
      const r = await put(path, fields as Record<string, unknown>);
      expect([label, r.status]).toEqual([label, 403]);
    }
  });
});
