// SHA-256, HMAC-SHA256 and PBKDF2-HMAC-SHA256 (FIPS 180-4, RFC 2104, RFC 8018) in plain
// TypeScript, for the backup password on iOS and Android, where the JS engine has no
// built-in key derivation. The tests check every result against Node's OpenSSL.
// Web uses the browser's own PBKDF2 (crypto.subtle), which gives the same bytes faster.

const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
  0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
  0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
  0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
  0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const IV = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const W = new Int32Array(64);

/** One SHA-256 compression of the 16-word block `m` into the state `h`. */
function compress(h: Int32Array, m: Int32Array) {
  for (let i = 0; i < 16; i++) W[i] = m[i];
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15];
    const b = W[i - 2];
    const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
    const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  let a = h[0];
  let b = h[1];
  let c = h[2];
  let d = h[3];
  let e = h[4];
  let f = h[5];
  let g = h[6];
  let hh = h[7];
  for (let i = 0; i < 64; i++) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (hh + s1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    hh = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  h[0] = (h[0] + a) | 0;
  h[1] = (h[1] + b) | 0;
  h[2] = (h[2] + c) | 0;
  h[3] = (h[3] + d) | 0;
  h[4] = (h[4] + e) | 0;
  h[5] = (h[5] + f) | 0;
  h[6] = (h[6] + g) | 0;
  h[7] = (h[7] + hh) | 0;
}

const wordsToBytes = (w: Int32Array, n = w.length) => {
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    out[i * 4] = w[i] >>> 24;
    out[i * 4 + 1] = (w[i] >>> 16) & 255;
    out[i * 4 + 2] = (w[i] >>> 8) & 255;
    out[i * 4 + 3] = w[i] & 255;
  }
  return out;
};

/** SHA-256 state after hashing `prefix` (whole 64-byte blocks only) — the reusable half of an HMAC. */
function absorb(state: Int32Array, bytes: Uint8Array) {
  const m = new Int32Array(16);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      m[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
    }
    compress(state, m);
  }
}

/** Finishes a hash whose state has absorbed `before` bytes, with `tail` (any length) still to come. */
function finish(state: Int32Array, before: number, tail: Uint8Array): Uint8Array {
  const total = before + tail.length;
  const padded = new Uint8Array(Math.ceil((tail.length + 9) / 64) * 64);
  padded.set(tail);
  padded[tail.length] = 0x80;
  const bits = total * 8;
  const at = padded.length - 8;
  // Lengths here stay far below 2^53 bits.
  const hi = Math.floor(bits / 2 ** 32);
  padded[at] = hi >>> 24;
  padded[at + 1] = (hi >>> 16) & 255;
  padded[at + 2] = (hi >>> 8) & 255;
  padded[at + 3] = hi & 255;
  padded[at + 4] = bits >>> 24;
  padded[at + 5] = (bits >>> 16) & 255;
  padded[at + 6] = (bits >>> 8) & 255;
  padded[at + 7] = bits & 255;
  absorb(state, padded);
  return wordsToBytes(state);
}

export function sha256(data: Uint8Array): Uint8Array {
  const whole = data.length - (data.length % 64);
  const state = IV.slice();
  absorb(state, data.subarray(0, whole));
  return finish(state, whole, data.subarray(whole));
}

/** The inner and outer HMAC states for a key, after their first block. */
function hmacStates(key: Uint8Array) {
  const k = new Uint8Array(64);
  k.set(key.length > 64 ? sha256(key) : key);
  const pad = (x: number) => k.map((b) => b ^ x);
  const inner = IV.slice();
  const outer = IV.slice();
  absorb(inner, pad(0x36));
  absorb(outer, pad(0x5c));
  return { inner, outer };
}

export function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const { inner, outer } = hmacStates(key);
  const whole = message.length - (message.length % 64);
  absorb(inner, message.subarray(0, whole));
  const innerHash = finish(inner, 64 + whole, message.subarray(whole));
  return finish(outer, 64, innerHash);
}

/**
 * PBKDF2-HMAC-SHA256 giving one 32-byte block. Each iteration hashes a fixed 32-byte message
 * after the precomputed key block, so it is two compressions with a constant padding block.
 * `pause` is awaited every `every` iterations so a long derivation leaves the UI responsive.
 */
export async function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  { pause, every = 4096 }: { pause?: () => Promise<void>; every?: number } = {},
): Promise<Uint8Array> {
  if (!Number.isInteger(iterations) || iterations < 1) throw new Error('iterations');
  const { inner, outer } = hmacStates(password);
  // U1 = HMAC(P, salt || INT(1))
  const first = new Uint8Array(salt.length + 4);
  first.set(salt);
  first[salt.length + 3] = 1;
  const whole = first.length - (first.length % 64);
  const s = inner.slice();
  absorb(s, first.subarray(0, whole));
  const u1 = finish(outer.slice(), 64, finish(s, 64 + whole, first.subarray(whole)));

  // Words of U, with the padding for a 32-byte message after a 64-byte key block (768 bits).
  const block = new Int32Array(16);
  for (let i = 0; i < 8; i++) block[i] = (u1[i * 4] << 24) | (u1[i * 4 + 1] << 16) | (u1[i * 4 + 2] << 8) | u1[i * 4 + 3];
  block[8] = 0x80000000 | 0;
  block[15] = 768;
  const t = block.slice(0, 8);
  const h = new Int32Array(8);
  for (let n = 1; n < iterations; n++) {
    h.set(inner);
    compress(h, block);
    for (let i = 0; i < 8; i++) block[i] = h[i];
    h.set(outer);
    compress(h, block);
    for (let i = 0; i < 8; i++) {
      block[i] = h[i];
      t[i] ^= h[i];
    }
    if (pause && n % every === 0) await pause();
  }
  return wordsToBytes(t);
}
