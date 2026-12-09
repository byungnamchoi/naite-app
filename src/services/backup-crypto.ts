// The primitives a backup file needs, for this platform. AES-256-GCM comes from expo-crypto
// (CryptoKit on iOS, javax.crypto on Android, WebCrypto on web). PBKDF2 is WebCrypto's on web;
// on iOS and Android, where expo-crypto has none, it is the domain's own (src/domain/pbkdf2.ts),
// which pauses every few thousand rounds so the screen keeps moving.

import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import { Platform } from 'react-native';

import type { BackupCrypto } from '@/domain/backup';
import { pbkdf2Sha256 } from '@/domain/pbkdf2';

const TAG_BYTES = 16;
const EVERY = 4096;
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let progress: ((fraction: number) => void) | null = null;

/** Follows the key derivation where it takes seconds (iOS and Android). Returns the unsubscribe. */
export function onKdfProgress(listener: (fraction: number) => void): () => void {
  progress = listener;
  return () => {
    if (progress === listener) progress = null;
  };
}

function nativePbkdf2(password: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  let done = 0;
  const pause = () => {
    done += EVERY;
    progress?.(Math.min(done / iterations, 1));
    return nextFrame();
  };
  return pbkdf2Sha256(password, salt, iterations, { pause, every: EVERY });
}

/** WebCrypto's types want a plain ArrayBuffer behind each view; ours always is. */
const buf = (b: Uint8Array) => b as Uint8Array<ArrayBuffer>;

async function webPbkdf2(password: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const subtle = globalThis.crypto.subtle;
  const key = await subtle.importKey('raw', buf(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: buf(salt), iterations }, key, 256));
}

export const backupCrypto: BackupCrypto = {
  randomBytes: (n) => getRandomBytes(n),
  pbkdf2: (password, salt, iterations) =>
    Platform.OS === 'web' ? webPbkdf2(password, salt, iterations) : nativePbkdf2(password, salt, iterations),
  seal: async (key, nonce, plaintext, additionalData) => {
    const sealed = await aesEncryptAsync(plaintext, await AESEncryptionKey.import(key), { nonce: { bytes: nonce }, additionalData });
    return sealed.ciphertext({ includeTag: true });
  },
  open: async (key, nonce, sealed, additionalData) => {
    try {
      const parts = AESSealedData.fromParts(nonce, sealed, TAG_BYTES);
      return await aesDecryptAsync(parts, await AESEncryptionKey.import(key), { additionalData });
    } catch {
      // A wrong tag (a changed byte anywhere) lands here: the caller says the file is damaged.
      return null;
    }
  },
};
