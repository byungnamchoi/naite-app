// Test fixture: the platform's WebCrypto (Node's, the same API the browser has), as the
// reference the app's own code is checked against and as a real AES-256-GCM for backups.
import type { BackupCrypto } from '../backup';

const subtle = globalThis.crypto.subtle;
/** WebCrypto's types want a plain ArrayBuffer behind the view; ours always is. */
const b = (x: Uint8Array) => x as Uint8Array<ArrayBuffer>;

export const randomBytes = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

export const refSha256 = async (data: Uint8Array) => new Uint8Array(await subtle.digest('SHA-256', b(data)));
export async function refHmac(key: Uint8Array, data: Uint8Array) {
  // WebCrypto refuses an empty HMAC key; HMAC pads it to a block of zeros, the same as one zero byte.
  const k = await subtle.importKey('raw', b(key.length ? key : new Uint8Array(1)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await subtle.sign('HMAC', k, b(data)));
}
export async function refPbkdf2(password: Uint8Array, salt: Uint8Array, iterations: number) {
  const k = await subtle.importKey('raw', b(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b(salt), iterations }, k, 256));
}

const aesKey = (raw: Uint8Array) => subtle.importKey('raw', b(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
export const webCrypto: BackupCrypto = {
  randomBytes,
  pbkdf2: refPbkdf2,
  seal: async (key, iv, plain, additionalData) =>
    new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: b(iv), additionalData: b(additionalData) }, await aesKey(key), b(plain))),
  open: async (key, iv, sealed, additionalData) => {
    try {
      return new Uint8Array(
        await subtle.decrypt({ name: 'AES-GCM', iv: b(iv), additionalData: b(additionalData) }, await aesKey(key), b(sealed)),
      );
    } catch {
      return null;
    }
  },
};
