import { describe, expect, it } from 'vitest';

import { NAMES } from '../fixtures/names';
import { sampleData } from '../sample';
import type { ISODate } from '../types';
import { decodeBase, decodeJournal, encodeBase, encodeJournal } from './device';
import type { Gen, KeyId } from './envelope';
import { newGen } from './envelope';
import { testCrypto } from './fixtures/memory';
import { sharedOf } from './shared';

const NOW = new Date('2026-12-16T00:00:00.000Z');
const shared = sharedOf(sampleData('2026-12-16' as ISODate, NAMES));
const gen = newGen(testCrypto);
const keyId = newGen(testCrypto) as unknown as KeyId;

describe('the device sync records', () => {
  it('read back what was written', () => {
    expect(decodeBase(encodeBase({ gen, keyId, shared }), NAMES, NOW)).toEqual({ gen, keyId, shared });
    expect(decodeJournal(encodeJournal({ gen, keyId, shared, confirmed: true }), NAMES, NOW)).toEqual({
      gen,
      keyId,
      shared,
      confirmed: true,
    });
  });

  it.each([
    ['nothing stored', null],
    ['not JSON', '{'],
    ['another version', JSON.stringify({ ...JSON.parse(encodeBase({ gen, keyId, shared })), v: 2 })],
    ['a made-up generation', encodeBase({ gen: 'x' as Gen, keyId, shared })],
    [
      'a payload from a newer app',
      JSON.stringify({ ...JSON.parse(encodeBase({ gen, keyId, shared })), payload: { ledgerVersion: 999, data: {} } }),
    ],
  ])('treat %s as absent', (_, text) => {
    expect(decodeBase(text, NAMES, NOW)).toBeNull();
    expect(decodeJournal(text, NAMES, NOW)).toBeNull();
  });

  it('need the confirmed flag for a journal', () => {
    expect(decodeJournal(encodeBase({ gen, keyId, shared }), NAMES, NOW)).toBeNull();
  });
});
