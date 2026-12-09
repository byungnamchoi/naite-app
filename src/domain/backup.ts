// The backup file: one JSON document that holds everything the app persists, so a ledger can
// leave the device and come back whole. Two shapes share a header:
//
//   plain:      { format, formatVersion, appVersion, createdAt, encrypted: false, ledgerVersion, data }
//   encrypted:  { format, formatVersion, appVersion, createdAt, encrypted: true, encryption, ciphertext }
//
// `ledgerVersion` is the schema of `data` (LEDGER_VERSION when written); an older one goes
// through migrateLedger on the way in, and every restore ends in parseLedgerData, the same
// boundary the app's own load uses. `formatVersion` versions the envelope itself.
//
// Encryption: a 32-byte master key from PBKDF2-HMAC-SHA256 over the NFC-normalized password
// (16-byte random salt, BACKUP_KDF_ITERATIONS rounds), split by HMAC-SHA256 into an AES key
// and a password check. AES-256-GCM (12-byte random nonce, 16-byte tag) seals the UTF-8 JSON
// of { ledgerVersion, data }, with the header as additional data, so changing any header field
// breaks the tag. The check tells a wrong password from a damaged file. Cryptographic
// primitives come in through BackupCrypto; everything here is pure.

import { fromBase64, sameBytes, toBase64, utf8Decode, utf8Encode } from './bytes';
import { newerFx } from './fx';
import { LEDGER_VERSION, migrateLedger } from './migrate';
import { hmacSha256 } from './pbkdf2';
import type { CategoryNames } from './taxonomy';
import { nameKey } from './taxonomy';
import type { Category, CategoryId, Entry, Favorite, ISODate, LedgerData, RecurringPlan, TagId } from './types';
import { parseLedgerData } from './validate';

export const BACKUP_FORMAT = 'naite-backup';
export const BACKUP_FORMAT_VERSION = 1;
/** OWASP's 2023 recommendation for PBKDF2-HMAC-SHA256. Stored in each file, so it can rise later. */
export const BACKUP_KDF_ITERATIONS = 600_000;
/** What a file may ask for: enough to read older files, not so much that a crafted one hangs the app. */
const ITERATIONS_RANGE = { min: 100_000, max: 5_000_000 } as const;
export const PASSWORD_MIN = 8;
/** Larger files are refused before parsing. Years of daily records stay far below this. */
export const BACKUP_MAX_BYTES = 50 * 1024 * 1024;

type Header = { format: typeof BACKUP_FORMAT; formatVersion: number; appVersion: string; createdAt: string };

export type PlainBackup = Header & { encrypted: false; ledgerVersion: number; data: unknown };
export type EncryptionParams = {
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-HMAC-SHA256';
  iterations: number;
  salt: string;
  nonce: string;
  /** HMAC of the derived key, to tell a wrong password from a damaged file. */
  check: string;
};
export type EncryptedBackup = Header & { encrypted: true; encryption: EncryptionParams; ciphertext: string };

/** What can go wrong reading a file, each with its own message. */
export type BackupProblem = 'damaged' | 'not-backup' | 'newer' | 'too-large' | 'wrong-password';

export type BackupCrypto = {
  randomBytes: (n: number) => Uint8Array;
  /** PBKDF2-HMAC-SHA256, 32 bytes. */
  pbkdf2: (password: Uint8Array, salt: Uint8Array, iterations: number) => Promise<Uint8Array>;
  /** AES-256-GCM: ciphertext followed by the 16-byte tag. */
  seal: (key: Uint8Array, nonce: Uint8Array, plaintext: Uint8Array, aad: Uint8Array) => Promise<Uint8Array>;
  /** null when the tag does not verify. */
  open: (key: Uint8Array, nonce: Uint8Array, sealed: Uint8Array, aad: Uint8Array) => Promise<Uint8Array | null>;
};

// ---- writing ----

export function buildBackup(data: LedgerData, meta: { appVersion: string; createdAt: string }): PlainBackup {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: meta.appVersion,
    createdAt: meta.createdAt,
    encrypted: false,
    ledgerVersion: LEDGER_VERSION,
    data,
  };
}

export const backupText = (doc: PlainBackup | EncryptedBackup) => `${JSON.stringify(doc, null, 2)}\n`;

/** The header fields, in a fixed order, as the bytes GCM authenticates. */
const headerBytes = (h: Header, e: EncryptionParams) =>
  utf8Encode(
    JSON.stringify([h.format, h.formatVersion, h.appVersion, h.createdAt, e.cipher, e.kdf, e.iterations, e.salt, e.nonce, e.check]),
  );

const KEY_INFO = utf8Encode('naite-backup v1 aes-256-gcm key');
const CHECK_INFO = utf8Encode('naite-backup v1 password check');

async function deriveKeys(password: string, salt: Uint8Array, iterations: number, crypto: BackupCrypto) {
  const master = await crypto.pbkdf2(utf8Encode(password.normalize('NFC')), salt, iterations);
  return { key: hmacSha256(master, KEY_INFO), check: hmacSha256(master, CHECK_INFO) };
}

export async function encryptBackup(
  doc: PlainBackup,
  password: string,
  crypto: BackupCrypto,
  iterations: number = BACKUP_KDF_ITERATIONS,
): Promise<EncryptedBackup> {
  const salt = crypto.randomBytes(16);
  const nonce = crypto.randomBytes(12);
  const { key, check } = await deriveKeys(password, salt, iterations, crypto);
  const header: Header = { format: doc.format, formatVersion: doc.formatVersion, appVersion: doc.appVersion, createdAt: doc.createdAt };
  const encryption: EncryptionParams = {
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-HMAC-SHA256',
    iterations,
    salt: toBase64(salt),
    nonce: toBase64(nonce),
    check: toBase64(check),
  };
  const payload = utf8Encode(JSON.stringify({ ledgerVersion: doc.ledgerVersion, data: doc.data }));
  const sealed = await crypto.seal(key, nonce, payload, headerBytes(header, encryption));
  return { ...header, encrypted: true, encryption, ciphertext: toBase64(sealed) };
}

// ---- reading ----

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);

export type ReadResult =
  { kind: 'plain'; doc: PlainBackup } | { kind: 'encrypted'; doc: EncryptedBackup } | { kind: 'problem'; problem: BackupProblem };

/** Recognizes a file's text as a plain or encrypted backup, or says what is wrong with it. */
export function readBackup(text: string): ReadResult {
  if (text.length > BACKUP_MAX_BYTES) return { kind: 'problem', problem: 'too-large' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // Cut short or garbled; a file that never was JSON (a photo, a CSV) lands here too.
    return { kind: 'problem', problem: text.trimStart().startsWith('{') ? 'damaged' : 'not-backup' };
  }
  if (!isRec(json) || json.format !== BACKUP_FORMAT) return { kind: 'problem', problem: 'not-backup' };
  const { formatVersion, appVersion, createdAt } = json;
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1)
    return { kind: 'problem', problem: 'damaged' };
  if (formatVersion > BACKUP_FORMAT_VERSION) return { kind: 'problem', problem: 'newer' };
  if (typeof appVersion !== 'string' || typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt)))
    return { kind: 'problem', problem: 'damaged' };
  const header: Header = { format: BACKUP_FORMAT, formatVersion, appVersion, createdAt };

  if (json.encrypted === true) {
    const e = json.encryption;
    if (
      !isRec(e) ||
      e.cipher !== 'AES-256-GCM' ||
      e.kdf !== 'PBKDF2-HMAC-SHA256' ||
      typeof e.iterations !== 'number' ||
      !Number.isInteger(e.iterations) ||
      e.iterations < ITERATIONS_RANGE.min ||
      e.iterations > ITERATIONS_RANGE.max ||
      fromBase64(String(e.salt))?.length !== 16 ||
      fromBase64(String(e.nonce))?.length !== 12 ||
      fromBase64(String(e.check))?.length !== 32 ||
      typeof json.ciphertext !== 'string' ||
      (fromBase64(json.ciphertext)?.length ?? 0) < 16
    )
      return { kind: 'problem', problem: 'damaged' };
    const encryption: EncryptionParams = {
      cipher: e.cipher,
      kdf: e.kdf,
      iterations: e.iterations,
      salt: String(e.salt),
      nonce: String(e.nonce),
      check: String(e.check),
    };
    return { kind: 'encrypted', doc: { ...header, encrypted: true, encryption, ciphertext: json.ciphertext } };
  }
  if (json.encrypted !== false || !isValidLedgerVersion(json.ledgerVersion) || !isRec(json.data))
    return {
      kind: 'problem',
      problem: typeof json.ledgerVersion === 'number' && json.ledgerVersion > LEDGER_VERSION ? 'newer' : 'damaged',
    };
  return { kind: 'plain', doc: { ...header, encrypted: false, ledgerVersion: json.ledgerVersion, data: json.data } };
}

const isValidLedgerVersion = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= LEDGER_VERSION;

/** Opens an encrypted backup: the plain document, or why not. */
export async function decryptBackup(
  doc: EncryptedBackup,
  password: string,
  crypto: BackupCrypto,
): Promise<{ ok: true; doc: PlainBackup } | { ok: false; problem: BackupProblem }> {
  const e = doc.encryption;
  // readBackup checked these decode.
  const salt = fromBase64(e.salt)!;
  const { key, check } = await deriveKeys(password, salt, e.iterations, crypto);
  if (!sameBytes(check, fromBase64(e.check)!)) return { ok: false, problem: 'wrong-password' };
  const plain = await crypto.open(key, fromBase64(e.nonce)!, fromBase64(doc.ciphertext)!, headerBytes(doc, e));
  const text = plain && utf8Decode(plain);
  let payload: unknown = null;
  try {
    payload = text === null ? null : JSON.parse(text);
  } catch {
    payload = null;
  }
  if (!isRec(payload) || !isRec(payload.data)) return { ok: false, problem: 'damaged' };
  if (!isValidLedgerVersion(payload.ledgerVersion))
    return {
      ok: false,
      problem: typeof payload.ledgerVersion === 'number' && payload.ledgerVersion > LEDGER_VERSION ? 'newer' : 'damaged',
    };
  const { format, formatVersion, appVersion, createdAt } = doc;
  return {
    ok: true,
    doc: { format, formatVersion, appVersion, createdAt, encrypted: false, ledgerVersion: payload.ledgerVersion, data: payload.data },
  };
}

/**
 * A plain document's data, upgraded to the current schema and validated by the app's own
 * load path. Rows that fail validation are dropped and counted, as on load. `now`: when, for a
 * migration that records it.
 */
export function restoreData(doc: PlainBackup, names: CategoryNames, now: Date): { data: LedgerData; dropped: number } {
  return parseLedgerData(migrateLedger(doc.data, doc.ledgerVersion, names, now), names);
}

// ---- what a file holds ----

export type LedgerSummary = {
  entries: { income: number; expense: number; trade: number; total: number };
  instruments: number;
  plans: number;
  /** Categories the user made; the built-in ones are in every ledger. */
  categories: number;
  tags: number;
  favorites: number;
  firstDate: ISODate | null;
  lastDate: ISODate | null;
};

export function summarize(data: LedgerData): LedgerSummary {
  const entries = { income: 0, expense: 0, trade: 0, total: data.entries.length };
  let firstDate: ISODate | null = null;
  let lastDate: ISODate | null = null;
  for (const e of data.entries) {
    entries[e.kind]++;
    if (firstDate === null || e.date < firstDate) firstDate = e.date;
    if (lastDate === null || e.date > lastDate) lastDate = e.date;
  }
  return {
    entries,
    instruments: Object.keys(data.instruments).length,
    plans: data.plans.length,
    categories: data.categories.filter((c) => !c.builtin).length,
    tags: data.tags.length,
    favorites: data.favorites.length,
    firstDate,
    lastDate,
  };
}

// ---- replacing and merging ----

/**
 * 전체 바꾸기: the file's data, keeping this device's choices about the device itself (app lock,
 * and whether it fetches rates at all) and the newer of the two sets of reference rates.
 */
export const replaceLedger = (current: LedgerData, incoming: LedgerData): LedgerData => {
  const { appLock, autoFx, autoFxSince } = current.settings;
  return { ...incoming, fx: newerFx(current.fx, incoming.fx), settings: { ...incoming.settings, appLock, autoFx, autoFxSince } };
};

export type MergeStats = {
  added: { entries: number; plans: number; instruments: number; categories: number; tags: number; favorites: number };
  /** Already here, exactly the same. */
  duplicates: number;
  /** A plan's month that is already recorded here: a plan records each month once. */
  planMonths: number;
  /** Same id, different content: this device's version stays. */
  conflicts: number;
};

/** Key-order-independent JSON, for "exactly the same" (absent and undefined fields agree). */
function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(',')}]`;
  if (isRec(x))
    return `{${Object.keys(x)
      .filter((k) => x[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(x[k])}`)
      .join(',')}}`;
  return JSON.stringify(x);
}

const planKey = (e: Entry) => (e.plan ? `${e.plan.planId}|${e.plan.month}` : null);

/**
 * 합치기: everything from the file that this device does not have, by id. A record with the
 * same id is skipped when identical and kept as it is here when not. Categories and tags with
 * the same name (and kind) are the same category or tag, whatever their ids, so references are
 * rewritten to this device's. Plan records keep one entry per plan and month. Prices and
 * reference rates keep the newer. Settings and the last-used choices stay as they are.
 * Merging the same file again adds nothing.
 */
export function mergeLedgers(current: LedgerData, incoming: LedgerData): { data: LedgerData; stats: MergeStats } {
  const stats: MergeStats = {
    added: { entries: 0, plans: 0, instruments: 0, categories: 0, tags: 0, favorites: 0 },
    duplicates: 0,
    planMonths: 0,
    conflicts: 0,
  };

  // Categories: by id, then by name within the kind; new ones go after this device's.
  const categories = [...current.categories];
  const catIds = new Map<string, CategoryId>();
  for (const c of incoming.categories) {
    const same = categories.find((x) => x.id === c.id) ?? categories.find((x) => x.kind === c.kind && nameKey(x.name) === nameKey(c.name));
    if (same) {
      catIds.set(c.id, same.id);
      continue;
    }
    const order = Math.max(-1, ...categories.filter((x) => x.kind === c.kind).map((x) => x.order)) + 1;
    const added: Category = { ...c, order };
    categories.push(added);
    catIds.set(c.id, c.id);
    stats.added.categories++;
  }
  const tags = [...current.tags];
  const tagIds = new Map<string, TagId>();
  for (const t of incoming.tags) {
    const same = tags.find((x) => x.id === t.id) ?? tags.find((x) => nameKey(x.name) === nameKey(t.name));
    if (same) {
      tagIds.set(t.id, same.id);
      continue;
    }
    tags.push(t);
    tagIds.set(t.id, t.id);
    stats.added.tags++;
  }
  const cat = (id: CategoryId) => catIds.get(id) ?? id;
  const tagList = (ids: readonly TagId[]) => [...new Set(ids.map((id) => tagIds.get(id) ?? id))];

  const remapEntry = (e: Entry): Entry =>
    e.kind === 'trade' ? { ...e, tagIds: tagList(e.tagIds) } : { ...e, categoryId: cat(e.categoryId), tagIds: tagList(e.tagIds) };
  const remapPlan = (p: RecurringPlan): RecurringPlan => ({
    ...p,
    template:
      p.template.kind === 'invest'
        ? { ...p.template, tagIds: tagList(p.template.tagIds) }
        : { ...p.template, categoryId: cat(p.template.categoryId), tagIds: tagList(p.template.tagIds) },
  });
  const remapFavorite = (f: Favorite): Favorite => ({
    ...f,
    template: { ...f.template, categoryId: cat(f.template.categoryId), tagIds: tagList(f.template.tagIds) },
  });

  /** Adds what is new by id; counts the rest. */
  const byId = <T extends { id: string }>(here: readonly T[], there: readonly T[], skip?: (x: T) => boolean) => {
    const known = new Map(here.map((x) => [x.id, canonical(x)]));
    const out = [...here];
    let added = 0;
    for (const x of there) {
      const mine = known.get(x.id);
      if (mine !== undefined) {
        if (mine === canonical(x)) stats.duplicates++;
        else stats.conflicts++;
      } else if (skip?.(x)) {
        stats.planMonths++;
      } else {
        out.push(x);
        known.set(x.id, canonical(x));
        added++;
      }
    }
    return { list: out, added };
  };

  const recorded = new Set(current.entries.map(planKey).filter((k): k is string => k !== null));
  const entries = byId(current.entries, incoming.entries.map(remapEntry), (e) => {
    const k = planKey(e);
    if (k === null) return false;
    if (recorded.has(k)) return true;
    recorded.add(k);
    return false;
  });
  const plans = byId(current.plans, incoming.plans.map(remapPlan));
  const favorites = byId(current.favorites, incoming.favorites.map(remapFavorite));
  stats.added.entries = entries.added;
  stats.added.plans = plans.added;
  stats.added.favorites = favorites.added;

  const instruments = { ...current.instruments };
  for (const [symbol, inst] of Object.entries(incoming.instruments)) {
    if (instruments[symbol]) continue;
    instruments[symbol] = inst;
    stats.added.instruments++;
  }
  // Prices and reference rates: the newer of the two.
  const quotes = { ...current.quotes };
  for (const [symbol, q] of Object.entries(incoming.quotes)) {
    const mine = quotes[symbol];
    if (!mine || Date.parse(q.asOf) > Date.parse(mine.asOf)) quotes[symbol] = q;
  }

  const fx = newerFx(current.fx, incoming.fx);

  return {
    data: { ...current, entries: entries.list, plans: plans.list, favorites: favorites.list, instruments, quotes, fx, categories, tags },
    stats,
  };
}

// ---- password ----

export type PasswordStrength = 'short' | 'weak' | 'fair' | 'strong';

/** A rough guide for the person choosing it: length matters most, then mixing kinds of characters. */
export function passwordStrength(password: string): PasswordStrength {
  const length = [...password].length;
  if (length < PASSWORD_MIN) return 'short';
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((re) => re.test(password)).length;
  const repeats = /^(.)\1+$/.test(password) || /^(0123456789|1234567890|abcdefgh|password|qwerty)/i.test(password);
  if (repeats) return 'weak';
  // A sentence of three or more words is a passphrase: long and hard to guess, even without symbols.
  const words = password.trim().split(/\s+/).length;
  if (length >= 16 || (length >= 12 && (kinds >= 3 || words >= 3))) return 'strong';
  if (length >= 10 || kinds >= 3) return 'fair';
  return 'weak';
}
