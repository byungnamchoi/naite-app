// JSON text as pure ASCII bytes, so the cipher input/output needs no
// TextEncoder/TextDecoder (not guaranteed on every JS engine we run on).

/** Escapes every non-ASCII UTF-16 unit as \uXXXX. Valid only for JSON text. */
export const escapeNonAscii = (json: string) => json.replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

export function asciiToBytes(ascii: string): Uint8Array {
  const out = new Uint8Array(ascii.length);
  for (let i = 0; i < ascii.length; i++) out[i] = ascii.charCodeAt(i);
  return out;
}

export function bytesToAscii(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return s;
}
