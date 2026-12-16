// One account's sync documents in Cloud Firestore, over its REST API (v1), as the SyncServer the
// sync run expects (src/domain/sync/engine.ts). Every request carries the user's ID token, so the
// security rules (firestore.rules) apply: an account reaches only users/{its uid}/...
//
//   users/{uid}/sync/key            the data key, sealed with the sync passphrase
//   users/{uid}/sync/head           the current snapshot: generation, key id, size, chunk count
//   users/{uid}/chunks/{gen}-{i}    the snapshot's ciphertext, in pieces under 1 MiB
//
// A snapshot is written in one commit: the new chunks (which must not exist yet), the head (which
// must still be the one the run read, by its update time) and deletes of the old chunks. Firestore
// applies all of it or none of it, so a reader never sees a head without its chunks. Answers are
// checked here: a document that does not decode is `damaged`, never half-used.

import { fromBase64, toBase64 } from '@/domain/bytes';
import type { SyncServer, Versioned } from '@/domain/sync/engine';
import { SyncFailure } from '@/domain/sync/engine';
import type { HeadEnvelope, KeyEnvelope, Sealed } from '@/domain/sync/envelope';
import { chunkId, parseHeadEnvelope, parseKeyEnvelope } from '@/domain/sync/envelope';

import type { FirebaseEndpoints } from './endpoints';
import type { HttpAnswer, Transport } from './http';

// ---- Firestore's typed values ----

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

/** A field value this client writes. */
export type FieldValue = string | number | Uint8Array | readonly string[];

export function encodeValue(v: FieldValue): Rec {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (v instanceof Uint8Array) return { bytesValue: toBase64(v) };
  return { arrayValue: { values: v.map((s) => ({ stringValue: s })) } };
}

export const encodeFields = (fields: Record<string, FieldValue>): Rec =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, encodeValue(v)]));

/** Marks a value this client does not read, so the envelope check refuses the document. */
const UNREADABLE = Symbol('unreadable');

export function decodeValue(x: unknown): unknown {
  if (!isRec(x)) return UNREADABLE;
  if (typeof x.stringValue === 'string') return x.stringValue;
  if (typeof x.integerValue === 'string' && /^-?\d{1,16}$/.test(x.integerValue)) {
    const n = Number(x.integerValue);
    return Number.isSafeInteger(n) ? n : UNREADABLE;
  }
  if (typeof x.bytesValue === 'string') return fromBase64(x.bytesValue) ?? UNREADABLE;
  if (isRec(x.arrayValue)) {
    const values = x.arrayValue.values ?? [];
    return Array.isArray(values) ? values.map(decodeValue) : UNREADABLE;
  }
  return UNREADABLE;
}

/** A REST document → its fields as plain values, and its update time. */
export function decodeDocument(doc: unknown): { fields: Rec; updateTime: string } | null {
  if (!isRec(doc) || typeof doc.updateTime !== 'string') return null;
  const fields = isRec(doc.fields) ? doc.fields : {};
  return { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decodeValue(v)])), updateTime: doc.updateTime };
}

const keyFields = (e: KeyEnvelope) =>
  encodeFields({ v: e.v, keyId: e.keyId, kdf: e.kdf, iterations: e.iterations, salt: e.salt, nonce: e.nonce, wrapped: e.wrapped });

const headFields = (h: HeadEnvelope) =>
  encodeFields({ v: h.v, gen: h.gen, keyId: h.keyId, nonce: h.nonce, size: h.size, chunks: h.chunks, history: h.history });

// ---- requests ----

/** Firebase uids are short and URL-safe; anything else is refused before it reaches a path. */
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;

/** A conflict on a commit: a precondition did not hold (the head moved, or a document exists). */
const CONFLICT = new Set(['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND']);
const statusOf = (json: unknown) => (isRec(json) && isRec(json.error) && typeof json.error.status === 'string' ? json.error.status : '');

const SMALL_ANSWER = 256_000;
/** Seven chunks of 900,000 bytes as base64, with the JSON around them. */
const CHUNKS_ANSWER = 12_000_000;
const timeoutFor = (bodyChars: number) => 20_000 + Math.ceil(bodyChars / 100_000) * 1000;

/**
 * `token(force)`: the current ID token, refreshed first when `force` (the last one was refused).
 * It throws SyncFailure('auth') when the session has ended.
 */
export function firestoreServer(
  ep: FirebaseEndpoints,
  uid: string,
  token: (force: boolean) => Promise<string>,
  send: Transport,
): SyncServer {
  if (!UID_RE.test(uid)) throw new SyncFailure('auth');
  const database = `projects/${encodeURIComponent(ep.projectId)}/databases/(default)/documents`;
  const docName = (path: string) => `${database}/users/${uid}/${path}`;
  const url = (path: string) => `${ep.firestore}/${path}`;
  const KEY = docName('sync/key');
  const HEAD = docName('sync/head');
  const chunkName = (gen: string, i: number) => docName(`chunks/${chunkId(gen as HeadEnvelope['gen'], i)}`);

  /** One request with the ID token; a refused token is refreshed once. */
  const request = async (method: 'GET' | 'POST', target: string, body: Rec | null, maxChars: number): Promise<HttpAnswer> => {
    const text = body === null ? undefined : JSON.stringify(body);
    const once = async (force: boolean) =>
      send({
        url: url(target),
        method,
        headers: {
          Authorization: `Bearer ${await token(force)}`,
          Accept: 'application/json',
          ...(text === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: text,
        maxChars,
        timeoutMs: timeoutFor(text?.length ?? 0),
      });
    const first = await once(false);
    if (first.status !== 401) return first;
    const second = await once(true);
    if (second.status === 401) throw new SyncFailure('auth');
    return second;
  };

  const failure = (a: HttpAnswer) => new SyncFailure(a.status === 401 ? 'auth' : 'server');

  const getDoc = async (name: string) => {
    const a = await request('GET', name, null, SMALL_ANSWER);
    if (a.status === 404) return null;
    if (a.status !== 200) throw failure(a);
    const doc = decodeDocument(a.json);
    if (!doc) throw new SyncFailure('damaged');
    return doc;
  };

  /** Applies `writes` all together; 'conflict' when a precondition did not hold. */
  const commit = async (writes: Rec[]): Promise<'ok' | 'conflict'> => {
    const a = await request('POST', `${database}:commit`, { writes }, SMALL_ANSWER);
    if (a.status === 200) return 'ok';
    if (CONFLICT.has(statusOf(a.json))) return 'conflict';
    throw failure(a);
  };

  const precondition = (expected: string | null) => (expected === null ? { exists: false } : { updateTime: expected });

  /** Names of the documents in `collection` (no field data comes back), every page. */
  const list = async (collection: string): Promise<string[]> => {
    const names: string[] = [];
    let page = '';
    for (let i = 0; i < 50; i++) {
      const query = `pageSize=300&mask.fieldPaths=none${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`;
      const a = await request('GET', `${docName(collection)}?${query}`, null, SMALL_ANSWER);
      if (a.status === 404) return names;
      if (a.status !== 200 || !isRec(a.json)) throw failure(a);
      const docs = a.json.documents ?? [];
      if (!Array.isArray(docs)) throw new SyncFailure('server');
      for (const d of docs)
        if (isRec(d) && typeof d.name === 'string' && d.name.startsWith(`${database}/users/${uid}/`)) names.push(d.name);
      page = typeof a.json.nextPageToken === 'string' ? a.json.nextPageToken : '';
      if (!page) return names;
    }
    throw new SyncFailure('server');
  };

  return {
    readKey: async (): Promise<Versioned<KeyEnvelope> | null> => {
      const doc = await getDoc(KEY);
      if (!doc) return null;
      const parsed = parseKeyEnvelope(doc.fields);
      if (!parsed.ok) throw new SyncFailure(parsed.problem);
      return { value: parsed.value, updateTime: doc.updateTime };
    },

    writeKey: (envelope, expected) =>
      commit([{ update: { name: KEY, fields: keyFields(envelope) }, currentDocument: precondition(expected) }]),

    readHead: async (): Promise<Versioned<HeadEnvelope> | null> => {
      const doc = await getDoc(HEAD);
      if (!doc) return null;
      const parsed = parseHeadEnvelope(doc.fields);
      if (!parsed.ok) throw new SyncFailure(parsed.problem);
      return { value: parsed.value, updateTime: doc.updateTime };
    },

    readChunks: async (head) => {
      const names = Array.from({ length: head.chunks }, (_, i) => chunkName(head.gen, i));
      const a = await request('POST', `${database}:batchGet`, { documents: names }, CHUNKS_ANSWER);
      if (a.status !== 200 || !Array.isArray(a.json)) throw failure(a);
      const found = new Map<string, Uint8Array>();
      for (const item of a.json) {
        if (!isRec(item) || !isRec(item.found) || typeof item.found.name !== 'string') continue;
        const doc = decodeDocument(item.found);
        const data = doc?.fields.data;
        if (!(data instanceof Uint8Array)) throw new SyncFailure('damaged');
        found.set(item.found.name, data);
      }
      const parts = names.map((n) => found.get(n));
      return parts.every((p): p is Uint8Array => p !== undefined) ? parts : null;
    },

    writeSnapshot: (sealed: Sealed, expected) =>
      commit([
        ...sealed.chunks.map((data, i) => ({
          update: { name: chunkName(sealed.head.gen, i), fields: encodeFields({ data }) },
          currentDocument: { exists: false },
        })),
        { update: { name: HEAD, fields: headFields(sealed.head) }, currentDocument: precondition(expected?.updateTime ?? null) },
        ...(expected ? Array.from({ length: expected.value.chunks }, (_, i) => ({ delete: chunkName(expected.value.gen, i) })) : []),
      ]),

    deleteAll: async () => {
      // Listed again after each pass: a device that wrote in between leaves nothing behind.
      // Deletes carry no precondition, and deleting what is gone succeeds.
      let chunks = await list('chunks');
      for (let pass = 0; pass < 3; pass++) {
        await commit([...chunks, HEAD, KEY].map((name) => ({ delete: name })));
        chunks = await list('chunks');
        if (chunks.length === 0) return;
      }
      throw new SyncFailure('busy');
    },
  };
}
