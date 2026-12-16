import { describe, expect, it } from 'vitest';

import { NAMES } from '../fixtures/names';
import { sampleData } from '../sample';
import type { ISODate } from '../types';
import type { Gen, HeadEnvelope } from './envelope';
import {
  CHUNK_BYTES,
  createKey,
  HISTORY_MAX,
  MAX_SNAPSHOT_BYTES,
  newGen,
  openKey,
  openSnapshot,
  parseHeadEnvelope,
  parseKeyEnvelope,
  rewrapKey,
  sealSnapshot,
  SYNC_KDF_ITERATIONS,
} from './envelope';
import { testCrypto as crypto } from './fixtures/memory';
import { sameShared } from './merge';
import { emptyShared, sharedOf } from './shared';

const UID = 'user-a';
const NOW = new Date('2026-12-16T00:00:00.000Z');
const shared = sharedOf(sampleData('2026-12-16' as ISODate, NAMES));

describe('the key document', () => {
  it('opens with the passphrase that sealed it, and only that one', async () => {
    const { envelope, dataKey } = await createKey('여름 바다 2026 소금빵', UID, crypto);
    expect(envelope).toMatchObject({ v: 1, kdf: 'PBKDF2-HMAC-SHA256', iterations: SYNC_KDF_ITERATIONS });
    expect(envelope.wrapped).toHaveLength(48);
    expect(await openKey(envelope, '여름 바다 2026 소금빵', UID, crypto)).toEqual(dataKey);
    expect(await openKey(envelope, '여름 바다 2026 소금빵!', UID, crypto)).toBeNull();
  });

  it('does not open for another account or with a changed parameter', async () => {
    const { envelope } = await createKey('passphrase-1', UID, crypto);
    expect(await openKey(envelope, 'passphrase-1', 'user-b', crypto)).toBeNull();
    expect(await openKey({ ...envelope, iterations: envelope.iterations + 1 }, 'passphrase-1', UID, crypto)).toBeNull();
  });

  it('normalizes the passphrase, so the same Hangul typed two ways opens it', async () => {
    const composed = '나이테 암호';
    const { envelope, dataKey } = await createKey(composed, UID, crypto);
    expect(await openKey(envelope, composed.normalize('NFD'), UID, crypto)).toEqual(dataKey);
  });

  it('rewraps the same data key under a new passphrase', async () => {
    const { envelope, dataKey } = await createKey('old-passphrase', UID, crypto);
    const next = await rewrapKey(dataKey, 'new-passphrase', UID, crypto);
    expect(next.keyId).toBe(envelope.keyId);
    expect(await openKey(next, 'new-passphrase', UID, crypto)).toEqual(dataKey);
    expect(await openKey(next, 'old-passphrase', UID, crypto)).toBeNull();
  });

  it('reads a stored document, refusing a damaged or newer one', async () => {
    const { envelope } = await createKey('passphrase-1', UID, crypto);
    const stored: Record<string, unknown> = { ...envelope };
    expect(parseKeyEnvelope(stored)).toEqual({ ok: true, value: envelope });
    expect(parseKeyEnvelope({ ...stored, v: 2 })).toEqual({ ok: false, problem: 'newer' });
    expect(parseKeyEnvelope({ ...stored, salt: new Uint8Array(8) })).toEqual({ ok: false, problem: 'damaged' });
    expect(parseKeyEnvelope({ ...stored, iterations: 10 ** 9 })).toEqual({ ok: false, problem: 'damaged' });
    expect(parseKeyEnvelope({ ...stored, kdf: 'scrypt' })).toEqual({ ok: false, problem: 'damaged' });
  });
});

describe('the snapshot', () => {
  it('round-trips a ledger, keeping history of earlier generations', async () => {
    const { dataKey } = await createKey('passphrase-1', UID, crypto);
    const first = await sealSnapshot(shared, newGen(crypto), dataKey, UID, null, crypto);
    if (first === 'too-large') throw new Error(first);
    const second = await sealSnapshot(shared, newGen(crypto), dataKey, UID, first.head, crypto);
    if (second === 'too-large') throw new Error(second);
    expect(second.head.history).toEqual([first.head.gen]);
    const opened = await openSnapshot(second.head, second.chunks, dataKey, UID, NAMES, NOW, crypto);
    expect(opened.ok && sameShared(opened.shared, shared)).toBe(true);
  });

  it('splits a large ledger into chunks and puts them back together', async () => {
    const { dataKey } = await createKey('passphrase-1', UID, crypto);
    const big = {
      ...shared,
      entries: Array.from({ length: 60 }, () => shared.entries)
        .flat()
        .map((e, i) => ({ ...e, id: `e${i}` })),
    };
    const sealed = await sealSnapshot(big, newGen(crypto), dataKey, UID, null, crypto);
    if (sealed === 'too-large') throw new Error(sealed);
    expect(sealed.chunks.length).toBeGreaterThan(1);
    expect(sealed.chunks.every((c) => c.length <= CHUNK_BYTES)).toBe(true);
    const opened = await openSnapshot(sealed.head, sealed.chunks, dataKey, UID, NAMES, NOW, crypto);
    expect(opened.ok && opened.shared.entries.length).toBe(big.entries.length);
    // In the wrong order the bytes no longer authenticate.
    const swapped = [sealed.chunks[1], sealed.chunks[0], ...sealed.chunks.slice(2)];
    expect(await openSnapshot(sealed.head, swapped, dataKey, UID, NAMES, NOW, crypto)).toEqual({ ok: false, problem: 'damaged' });
  });

  it('refuses a ledger larger than one snapshot can hold, before sealing anything', async () => {
    const { dataKey } = await createKey('passphrase-1', UID, crypto);
    const memo = 'x'.repeat(60);
    const huge = {
      ...emptyShared(NAMES),
      entries: Array.from({ length: Math.ceil(MAX_SNAPSHOT_BYTES / 150) }, (_, i) => ({ ...shared.entries[0], id: `e${i}`, memo })),
    };
    expect(await sealSnapshot(huge, newGen(crypto), dataKey, UID, null, crypto)).toBe('too-large');
  });

  it('does not open with another data key, for another account, or under another generation', async () => {
    const a = await createKey('passphrase-1', UID, crypto);
    const b = await createKey('passphrase-1', UID, crypto);
    const sealed = await sealSnapshot(shared, newGen(crypto), a.dataKey, UID, null, crypto);
    if (sealed === 'too-large') throw new Error(sealed);
    expect(await openSnapshot(sealed.head, sealed.chunks, b.dataKey, UID, NAMES, NOW, crypto)).toEqual({ ok: false, problem: 'other-key' });
    expect(await openSnapshot(sealed.head, sealed.chunks, a.dataKey, 'user-b', NAMES, NOW, crypto)).toEqual({
      ok: false,
      problem: 'damaged',
    });
    const moved: HeadEnvelope = { ...sealed.head, gen: newGen(crypto) };
    expect(await openSnapshot(moved, sealed.chunks, a.dataKey, UID, NAMES, NOW, crypto)).toEqual({ ok: false, problem: 'damaged' });
  });

  it('reads a stored head, refusing a damaged or newer one', async () => {
    const { dataKey } = await createKey('passphrase-1', UID, crypto);
    const sealed = await sealSnapshot(shared, newGen(crypto), dataKey, UID, null, crypto);
    if (sealed === 'too-large') throw new Error(sealed);
    const stored: Record<string, unknown> = { ...sealed.head };
    expect(parseHeadEnvelope(stored)).toEqual({ ok: true, value: sealed.head });
    expect(parseHeadEnvelope({ ...stored, v: 2 })).toEqual({ ok: false, problem: 'newer' });
    expect(parseHeadEnvelope({ ...stored, chunks: 2 })).toEqual({ ok: false, problem: 'damaged' });
    expect(parseHeadEnvelope({ ...stored, gen: '../../x' })).toEqual({ ok: false, problem: 'damaged' });
    const longHistory = Array.from({ length: HISTORY_MAX + 1 }, () => newGen(crypto) as Gen);
    expect(parseHeadEnvelope({ ...stored, history: longHistory })).toEqual({ ok: false, problem: 'damaged' });
  });
});
