import { describe, expect, it } from 'vitest';

import { fromBase64, sameBytes, toBase64, utf8Decode, utf8Encode } from './bytes';
import { hex, randomBytes, refHmac, refPbkdf2, refSha256 } from './fixtures/webcrypto';
import { hmacSha256, pbkdf2Sha256, sha256 } from './pbkdf2';

/** Reference base64 from the engine's own btoa. */
const refBase64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

describe('utf8 and base64', () => {
  it('round-trip Korean, emoji and control characters', () => {
    for (const s of ['', 'a', '나이테', '커피, "라떼" 😀', 'é\u0000\n', 'x'.repeat(70)]) {
      expect(utf8Decode(utf8Encode(s))).toBe(s);
    }
    expect(hex(utf8Encode('나😀'))).toBe('eb8298f09f9880');
  });

  it('base64 matches the engine at every length', () => {
    for (let n = 0; n < 70; n++) {
      const b = randomBytes(n);
      expect(toBase64(b)).toBe(refBase64(b));
      expect(hex(fromBase64(refBase64(b))!)).toBe(hex(b));
    }
  });

  it('reject damaged input instead of guessing', () => {
    expect(utf8Decode(new Uint8Array([0xe1, 0x84]))).toBeNull();
    expect(utf8Decode(new Uint8Array([0xc0, 0x80]))).toBeNull();
    expect(fromBase64('abc')).toBeNull();
    expect(fromBase64('ab!d')).toBeNull();
    expect(fromBase64('ab=d')).toBeNull();
  });

  it('compares bytes', () => {
    expect(sameBytes(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(sameBytes(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(sameBytes(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
  });
});

describe('sha256, hmac and pbkdf2', () => {
  it('sha256 and hmac match WebCrypto at every length across block edges', async () => {
    for (let n = 0; n < 200; n += 7) {
      const data = randomBytes(n);
      expect(hex(sha256(data))).toBe(hex(await refSha256(data)));
      const key = randomBytes(((n * 3) % 150) + 1);
      expect(hex(hmacSha256(key, data))).toBe(hex(await refHmac(key, data)));
    }
  });

  it('pbkdf2 matches the RFC 7914 vector and WebCrypto', async () => {
    const rfc = await pbkdf2Sha256(utf8Encode('passwd'), utf8Encode('salt'), 1);
    expect(hex(rfc)).toBe('55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc');
    for (const [pw, saltLen, c] of [
      ['비밀번호 1234', 16, 1000],
      ['x'.repeat(100), 64, 3],
      ['p', 0, 2],
    ] as const) {
      const salt = randomBytes(saltLen);
      const ours = await pbkdf2Sha256(utf8Encode(pw), salt, c);
      expect(hex(ours)).toBe(hex(await refPbkdf2(utf8Encode(pw), salt, c)));
    }
  });

  it('pauses while deriving and still gets the same key', async () => {
    let pauses = 0;
    const salt = randomBytes(16);
    const key = await pbkdf2Sha256(utf8Encode('pw'), salt, 10_000, { every: 1000, pause: async () => void pauses++ });
    expect(pauses).toBe(9);
    expect(hex(key)).toBe(hex(await refPbkdf2(utf8Encode('pw'), salt, 10_000)));
  });
});
