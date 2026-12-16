// What sync stores on the server for one account, and how it is sealed. The server only ever
// holds ciphertext, random ids, sizes and the key-derivation parameters.
//
//   key:      { v, keyId, kdf, iterations, salt, nonce, wrapped }
//             wrapped = AES-256-GCM(KEK, nonce, dataKey), KEK from the sync passphrase
//   head:     { v, gen, keyId, nonce, size, chunks, history }
//   chunk i:  { gen, i, data }   data = bytes [i * CHUNK_BYTES, ...) of the snapshot ciphertext
//             snapshot = AES-256-GCM(dataKey, nonce, UTF-8 JSON { ledgerVersion, data })
//
// The data key is 32 random bytes made once per account. The passphrase only wraps it, so
// changing the passphrase rewrites the key document and nothing else, and a new device needs
// only the passphrase. KEK = HMAC-SHA256(PBKDF2-HMAC-SHA256(NFC passphrase, salt, iterations),
// "naite-sync v1 key wrap"). Each GCM call authenticates a header as additional data (the
// account's uid, the key id, and for a snapshot its generation and size), so a document moved to
// another account or a chunk from another generation fails to open. `v` versions the envelope;
// a newer one than this app knows is refused, never guessed at. Primitives come in through
// BackupCrypto (src/services/backup-crypto.ts); everything here is pure.

import type { BackupCrypto } from '../backup';
import { toBase64, utf8Decode, utf8Encode } from '../bytes';
import { hmacSha256 } from '../pbkdf2';
import type { CategoryNames } from '../taxonomy';
import type { SharedLedger } from './shared';
import { parseSharedPayload, sharedPayload } from './shared';

export const SYNC_ENVELOPE_VERSION = 1;
export const SYNC_KDF = 'PBKDF2-HMAC-SHA256';
/** The same cost as an encrypted backup file (OWASP 2023). Stored in the key document, so it can rise later. */
export const SYNC_KDF_ITERATIONS = 600_000;
/** What a key document may ask for: enough to read older ones, not so much that a crafted one hangs the app. */
const ITERATIONS_RANGE = { min: 100_000, max: 5_000_000 } as const;
/** Raw bytes per chunk document: under Firestore's 1 MiB document limit with room for the name and fields. */
export const CHUNK_BYTES = 900_000;
/**
 * At most this many chunks, so one commit (new chunks as base64, the head, deletes of the old
 * chunks) stays under 10 MiB, Firestore's request limit for transactions.
 */
export const MAX_CHUNKS = 7;
export const MAX_SNAPSHOT_BYTES = CHUNK_BYTES * MAX_CHUNKS;
/** Generations the head remembers, so a device can tell its write landed even after others wrote. */
export const HISTORY_MAX = 16;

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
/** One snapshot on the server: 16 random bytes, base64url. */
export type Gen = Brand<string, 'Gen'>;
/** One data key: 16 random bytes, base64url. Changes only when the sync data is started over. */
export type KeyId = Brand<string, 'KeyId'>;

export type KeyEnvelope = {
  v: typeof SYNC_ENVELOPE_VERSION;
  keyId: KeyId;
  kdf: typeof SYNC_KDF;
  iterations: number;
  salt: Uint8Array;
  nonce: Uint8Array;
  wrapped: Uint8Array;
};

export type HeadEnvelope = {
  v: typeof SYNC_ENVELOPE_VERSION;
  gen: Gen;
  keyId: KeyId;
  nonce: Uint8Array;
  /** Ciphertext bytes, tag included. */
  size: number;
  chunks: number;
  /** Earlier generations, oldest first, at most HISTORY_MAX. */
  history: Gen[];
};

export type DataKey = { keyId: KeyId; key: Uint8Array };

const ID_RE = /^[A-Za-z0-9_-]{22}$/;
const randomId = (crypto: BackupCrypto) => toBase64(crypto.randomBytes(16)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const newGen = (crypto: BackupCrypto) => randomId(crypto) as Gen;

/** The chunk document's id for generation `gen`, chunk `i`. */
export const chunkId = (gen: Gen, i: number) => `${gen}-${i}`;

// ---- reading what the server returned (already decoded from Firestore values) ----

type Rec = Record<string, unknown>;
const isBytes = (x: unknown, n?: number): x is Uint8Array => x instanceof Uint8Array && (n === undefined || x.length === n);
const isInt = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const isId = (x: unknown): x is string => typeof x === 'string' && ID_RE.test(x);

export type EnvelopeRead<T> = { ok: true; value: T } | { ok: false; problem: 'damaged' | 'newer' };

function version(x: Rec): EnvelopeRead<null> {
  if (!isInt(x.v, 1, Number.MAX_SAFE_INTEGER)) return { ok: false, problem: 'damaged' };
  return x.v > SYNC_ENVELOPE_VERSION ? { ok: false, problem: 'newer' } : { ok: true, value: null };
}

export function parseKeyEnvelope(x: Rec): EnvelopeRead<KeyEnvelope> {
  const v = version(x);
  if (!v.ok) return v;
  const { keyId, kdf, iterations, salt, nonce, wrapped } = x;
  if (
    !isId(keyId) ||
    kdf !== SYNC_KDF ||
    !isInt(iterations, ITERATIONS_RANGE.min, ITERATIONS_RANGE.max) ||
    !isBytes(salt, 16) ||
    !isBytes(nonce, 12) ||
    !isBytes(wrapped, 48)
  )
    return { ok: false, problem: 'damaged' };
  return { ok: true, value: { v: SYNC_ENVELOPE_VERSION, keyId: keyId as KeyId, kdf, iterations, salt, nonce, wrapped } };
}

export function parseHeadEnvelope(x: Rec): EnvelopeRead<HeadEnvelope> {
  const v = version(x);
  if (!v.ok) return v;
  const { gen, keyId, nonce, size, chunks, history } = x;
  if (
    !isId(gen) ||
    !isId(keyId) ||
    !isBytes(nonce, 12) ||
    !isInt(chunks, 1, MAX_CHUNKS) ||
    !isInt(size, 16, chunks * CHUNK_BYTES) ||
    size <= (chunks - 1) * CHUNK_BYTES ||
    !Array.isArray(history) ||
    history.length > HISTORY_MAX ||
    !history.every(isId)
  )
    return { ok: false, problem: 'damaged' };
  return {
    ok: true,
    value: { v: SYNC_ENVELOPE_VERSION, gen: gen as Gen, keyId: keyId as KeyId, nonce, size, chunks, history: history as Gen[] },
  };
}

// ---- the data key ----

const KEK_INFO = utf8Encode('naite-sync v1 key wrap');
const aad = (parts: readonly (string | number)[]) => utf8Encode(JSON.stringify(parts));
const keyAad = (uid: string, e: Pick<KeyEnvelope, 'v' | 'keyId' | 'kdf' | 'iterations' | 'salt'>) =>
  aad(['naite-sync-key', e.v, uid, e.keyId, e.kdf, e.iterations, toBase64(e.salt)]);

async function kek(passphrase: string, salt: Uint8Array, iterations: number, crypto: BackupCrypto) {
  return hmacSha256(await crypto.pbkdf2(utf8Encode(passphrase.normalize('NFC')), salt, iterations), KEK_INFO);
}

async function wrap(dataKey: DataKey, passphrase: string, uid: string, crypto: BackupCrypto, iterations: number): Promise<KeyEnvelope> {
  const salt = crypto.randomBytes(16);
  const nonce = crypto.randomBytes(12);
  const head = { v: SYNC_ENVELOPE_VERSION, keyId: dataKey.keyId, kdf: SYNC_KDF, iterations, salt } as const;
  const wrapped = await crypto.seal(await kek(passphrase, salt, iterations, crypto), nonce, dataKey.key, keyAad(uid, head));
  return { ...head, nonce, wrapped };
}

/** A new data key for the account, and its key document sealed with `passphrase`. */
export async function createKey(
  passphrase: string,
  uid: string,
  crypto: BackupCrypto,
  iterations: number = SYNC_KDF_ITERATIONS,
): Promise<{ envelope: KeyEnvelope; dataKey: DataKey }> {
  const dataKey: DataKey = { keyId: randomId(crypto) as KeyId, key: crypto.randomBytes(32) };
  return { envelope: await wrap(dataKey, passphrase, uid, crypto, iterations), dataKey };
}

/** The same data key under a new passphrase (new salt and nonce): 동기화 암호 바꾸기. */
export const rewrapKey = (
  dataKey: DataKey,
  passphrase: string,
  uid: string,
  crypto: BackupCrypto,
  iterations: number = SYNC_KDF_ITERATIONS,
) => wrap(dataKey, passphrase, uid, crypto, iterations);

/** The data key, or null when the passphrase is wrong (or the document was changed). */
export async function openKey(e: KeyEnvelope, passphrase: string, uid: string, crypto: BackupCrypto): Promise<DataKey | null> {
  const key = await crypto.open(await kek(passphrase, e.salt, e.iterations, crypto), e.nonce, e.wrapped, keyAad(uid, e));
  return key && key.length === 32 ? { keyId: e.keyId, key } : null;
}

// ---- the snapshot ----

const snapshotAad = (uid: string, h: Pick<HeadEnvelope, 'v' | 'keyId' | 'gen' | 'size' | 'chunks'>) =>
  aad(['naite-sync-snapshot', h.v, uid, h.keyId, h.gen, h.size, h.chunks]);

/** GCM adds a 16-byte tag. */
const TAG_BYTES = 16;

export type Sealed = { head: HeadEnvelope; chunks: Uint8Array[] };

/**
 * `shared` sealed as generation `gen`, following `previous` (null for the account's first). Too
 * large for MAX_CHUNKS chunks: 'too-large', and nothing is written.
 */
export async function sealSnapshot(
  shared: SharedLedger,
  gen: Gen,
  dataKey: DataKey,
  uid: string,
  previous: HeadEnvelope | null,
  crypto: BackupCrypto,
): Promise<Sealed | 'too-large'> {
  const plain = utf8Encode(JSON.stringify(sharedPayload(shared)));
  const size = plain.length + TAG_BYTES;
  if (size > MAX_SNAPSHOT_BYTES) return 'too-large';
  const chunks = Math.max(1, Math.ceil(size / CHUNK_BYTES));
  const history = previous ? [...previous.history, previous.gen].slice(-HISTORY_MAX) : [];
  const nonce = crypto.randomBytes(12);
  const head: HeadEnvelope = { v: SYNC_ENVELOPE_VERSION, gen, keyId: dataKey.keyId, nonce, size, chunks, history };
  const sealed = await crypto.seal(dataKey.key, nonce, plain, snapshotAad(uid, head));
  const parts = Array.from({ length: chunks }, (_, i) => sealed.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES));
  return { head, chunks: parts };
}

export type Opened = { ok: true; shared: SharedLedger } | { ok: false; problem: 'damaged' | 'newer' | 'other-key' };

/**
 * The snapshot `head` describes, from its chunks in order. 'other-key': sealed with a data key
 * this device does not hold (the sync data was started over on another device). 'damaged': the
 * chunks do not fit the head or fail to authenticate, including chunks read in the middle of
 * another device's write; reading again settles that.
 */
export async function openSnapshot(
  head: HeadEnvelope,
  chunks: readonly Uint8Array[],
  dataKey: DataKey,
  uid: string,
  names: CategoryNames,
  now: Date,
  crypto: BackupCrypto,
): Promise<Opened> {
  if (head.keyId !== dataKey.keyId) return { ok: false, problem: 'other-key' };
  if (chunks.length !== head.chunks || chunks.reduce((n, c) => n + c.length, 0) !== head.size) return { ok: false, problem: 'damaged' };
  const joined = new Uint8Array(head.size);
  let at = 0;
  for (const c of chunks) {
    joined.set(c, at);
    at += c.length;
  }
  const plain = await crypto.open(dataKey.key, head.nonce, joined, snapshotAad(uid, head));
  const text = plain && utf8Decode(plain);
  let payload: unknown = null;
  try {
    payload = text === null ? null : JSON.parse(text);
  } catch {
    payload = null;
  }
  const parsed = parseSharedPayload(payload, names, now);
  return parsed.ok ? { ok: true, shared: parsed.shared } : parsed;
}
