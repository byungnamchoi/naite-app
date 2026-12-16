// Where the device keeps what it needs to stay signed in to sync: the account (uid, email), the
// refresh token, and the data key that opens the account's records. iOS and Android: the Keychain
// and Keystore through expo-secure-store, readable only while the device is unlocked and never
// moved to another device by a backup restore (a new device signs in and enters the passphrase
// again). Web, which expo-secure-store does not cover: the browser's localStorage, in plain text,
// as the privacy policy says; anyone with access to the browser profile can read it there.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { fromBase64, toBase64 } from '@/domain/bytes';
import type { DataKey, KeyId } from '@/domain/sync/envelope';
import { isSyncId } from '@/domain/sync/envelope';

import type { StoredSession } from './session';

const SESSION = 'naite.sync.session.v1';
const KEY = 'naite.sync.key.v1';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const store =
  Platform.OS === 'web'
    ? { get: AsyncStorage.getItem, set: AsyncStorage.setItem, remove: AsyncStorage.removeItem }
    : {
        get: (k: string) => SecureStore.getItemAsync(k, options),
        set: (k: string, v: string) => SecureStore.setItemAsync(k, v, options),
        remove: (k: string) => SecureStore.deleteItemAsync(k, options),
      };

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const read = async (k: string): Promise<Rec | null> => {
  try {
    const text = await store.get(k);
    const x: unknown = text === null ? null : JSON.parse(text);
    return isRec(x) ? x : null;
  } catch {
    return null;
  }
};
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;

export interface CredentialVault {
  readSession(): Promise<StoredSession | null>;
  writeSession(s: StoredSession): Promise<void>;
  /** The data key, only if it was stored for `uid`. */
  readKey(uid: string): Promise<DataKey | null>;
  writeKey(uid: string, key: DataKey): Promise<void>;
  clearKey(): Promise<void>;
  /** Signs the device out: the session and the key. */
  clear(): Promise<void>;
}

export const credentialVault: CredentialVault = {
  readSession: async () => {
    const x = await read(SESSION);
    return x && str(x.uid, 128) && str(x.email, 320) && str(x.refreshToken, 4096)
      ? { uid: x.uid, email: x.email, refreshToken: x.refreshToken }
      : null;
  },
  writeSession: (s) => store.set(SESSION, JSON.stringify({ uid: s.uid, email: s.email, refreshToken: s.refreshToken })),
  readKey: async (uid) => {
    const x = await read(KEY);
    const key = x && typeof x.key === 'string' ? fromBase64(x.key) : null;
    return x && x.uid === uid && isSyncId(x.keyId) && key?.length === 32 ? { keyId: x.keyId as KeyId, key } : null;
  },
  writeKey: (uid, k) => store.set(KEY, JSON.stringify({ uid, keyId: k.keyId, key: toBase64(k.key) })),
  clearKey: () => store.remove(KEY),
  clear: async () => {
    await store.remove(KEY);
    await store.remove(SESSION);
  },
};
