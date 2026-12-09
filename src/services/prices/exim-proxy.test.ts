import { describe, expect, it } from 'vitest';

import { parseProxyRate } from './exim-proxy';
import { PriceError } from './provider';

const at = new Date('2026-12-09T03:00:00Z');
const kind = (json: unknown) => {
  try {
    parseProxyRate(json, at);
    return 'ok';
  } catch (e) {
    return e instanceof PriceError ? e.kind : 'other';
  }
};

describe('parseProxyRate', () => {
  it('turns the proxy answer into a USD/KRW quote', () => {
    expect(parseProxyRate({ rate: 1385.2, asOf: '2026-12-09T02:00:00Z' }, at)).toEqual({
      symbol: 'KRW=X',
      price: 1385.2,
      currency: 'KRW',
      asOf: '2026-12-09T02:00:00.000Z',
      source: 'live',
    });
  });

  it.each([
    ['not an object', 'x'],
    ['no rate', { asOf: '2026-12-09T02:00:00Z' }],
    ['a rate out of range', { rate: 0, asOf: '2026-12-09T02:00:00Z' }],
    ['a string rate', { rate: '1385', asOf: '2026-12-09T02:00:00Z' }],
    ['no time', { rate: 1385 }],
    ['a time in the future', { rate: 1385, asOf: '2026-12-12T00:00:00Z' }],
    ['not a time', { rate: 1385, asOf: 'yesterday' }],
  ])('rejects %s', (_, json) => {
    expect(kind(json)).toBe('bad_response');
  });
});
