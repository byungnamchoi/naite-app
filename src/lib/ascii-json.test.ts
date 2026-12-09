import { describe, expect, it } from 'vitest';

import { asciiToBytes, bytesToAscii, escapeNonAscii } from './ascii-json';

describe('ascii JSON round trip', () => {
  it('preserves Korean text and emoji through bytes', () => {
    const value = { memo: '점심 🍜 식비', name: 'TIGER 미국S&P500', amount: 12000 };
    const ascii = escapeNonAscii(JSON.stringify(value));
    expect(/^[\x00-\x7e]*$/.test(ascii)).toBe(true);
    const bytes = asciiToBytes(ascii);
    expect(JSON.parse(bytesToAscii(bytes))).toEqual(value);
  });

  it('handles payloads larger than one chunk', () => {
    const big = JSON.stringify({ rows: Array.from({ length: 3000 }, (_, i) => `행${i}`) });
    expect(JSON.parse(bytesToAscii(asciiToBytes(escapeNonAscii(big))))).toEqual(JSON.parse(big));
  });
});
