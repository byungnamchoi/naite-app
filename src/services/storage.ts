// The one place the ledger touches the disk. Swap this for SQLite later
// without changing the store.
//
// Native: AES-256-GCM (expo-crypto, native) over the JSON blob in
// AsyncStorage; the key lives in the Keychain/Keystore via expo-secure-store.
// Web (a dev/verification surface only): plain localStorage.
//
// Writes to one key go one at a time, newest last (src/lib/write-lane.ts): two encrypted writes
// racing could otherwise land the older blob last.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESKeySize, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

import { asciiToBytes, bytesToAscii, escapeNonAscii } from '@/lib/ascii-json';
import type { LaneWrite } from '@/lib/write-lane';
import { writeLanes } from '@/lib/write-lane';

const KEY_NAME = 'naite.ledger.key.v1';
const PREFIX = 'enc1:';

let keyPromise: Promise<AESEncryptionKey> | null = null;

/** Loads the device key, creating it on first write. Never logged, never leaves SecureStore. */
function getKey(create: boolean): Promise<AESEncryptionKey> {
  keyPromise ??= (async () => {
    const hex = await SecureStore.getItemAsync(KEY_NAME);
    if (hex) return AESEncryptionKey.import(hex, 'hex');
    if (!create) throw new Error('missing key');
    const key = await AESEncryptionKey.generate(AESKeySize.AES256);
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded('hex'), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED,
    });
    return key;
  })();
  keyPromise.catch(() => {
    keyPromise = null;
  });
  return keyPromise;
}

/** Keeps an unreadable blob aside instead of letting the next write destroy it. */
async function quarantine(name: string, raw: string) {
  await AsyncStorage.setItem(`${name}.unreadable.${Date.now()}`, raw);
  await AsyncStorage.removeItem(name);
}

/** Returns only text that parses as JSON, so a corrupt blob can never crash hydration. */
async function readJson(name: string, decode: (raw: string) => Promise<string>): Promise<string | null> {
  const raw = await AsyncStorage.getItem(name);
  if (raw === null) return null;
  try {
    const text = await decode(raw);
    JSON.parse(text);
    return text;
  } catch {
    await quarantine(name, raw);
    return null;
  }
}

const writeEncrypted: LaneWrite = async (name, value) => {
  if (value === null) return AsyncStorage.removeItem(name);
  const key = await getKey(true);
  const sealed = await aesEncryptAsync(asciiToBytes(escapeNonAscii(value)), key);
  await AsyncStorage.setItem(name, PREFIX + (await sealed.combined('base64')));
};

const writePlain: LaneWrite = (name, value) => (value === null ? AsyncStorage.removeItem(name) : AsyncStorage.setItem(name, value));

const lanes = writeLanes(Platform.OS === 'web' ? writePlain : writeEncrypted);

/** A read waits for the writes already asked for, so it sees the newest value. */
const settled = (name: string) => lanes.flush(name).catch(() => undefined);

const encryptedStorage: StateStorage = {
  getItem: async (name) => {
    await settled(name);
    return readJson(name, async (raw) => {
      if (!raw.startsWith(PREFIX)) throw new Error('not encrypted');
      const key = await getKey(false);
      const plain = await aesDecryptAsync(AESSealedData.fromCombined(raw.slice(PREFIX.length)), key);
      return bytesToAscii(plain);
    });
  },
  setItem: lanes.set,
  removeItem: lanes.remove,
};

const plainStorage: StateStorage = {
  getItem: async (name) => {
    await settled(name);
    return readJson(name, async (raw) => raw);
  },
  setItem: lanes.set,
  removeItem: lanes.remove,
};

/**
 * Resolves once everything written to `name` through ledgerStorage is on disk; rejects when the
 * last write failed. Sync waits on it before recording that the device holds a generation.
 */
export const flushLedgerWrites = (name: string): Promise<void> => lanes.flush(name);

/**
 * Before a schema migration rewrites the blob, keep the old one byte for byte under
 * `<name>.v<version>.backup` (still encrypted on device), once. Never throws: a failed
 * copy must not stop the data from loading.
 */
export async function keepCopyBeforeMigration(name: string, fromVersion: number): Promise<void> {
  try {
    const key = `${name}.v${fromVersion}.backup`;
    if ((await AsyncStorage.getItem(key)) !== null) return;
    const raw = await AsyncStorage.getItem(name);
    if (raw !== null) await AsyncStorage.setItem(key, raw);
  } catch {
    // The migration itself keeps everything; the copy is only a second line of defense.
  }
}

/**
 * For "모든 데이터 삭제": removes what sits beside the blob, the pre-migration copies
 * (`<name>.v<N>.backup`) and quarantined unreadable blobs (`<name>.unreadable.<time>`).
 * The store rewrites the blob itself. Never throws: deleting is best effort, and the next
 * call removes whatever is left.
 */
export async function removeLedgerCopies(name: string): Promise<void> {
  try {
    const copies = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(`${name}.`));
    if (copies.length > 0) await AsyncStorage.multiRemove(copies);
  } catch {
    // Nothing to report: the copies stay encrypted on device and a later delete retries.
  }
}

export const ledgerStorage: StateStorage = Platform.OS === 'web' ? plainStorage : encryptedStorage;

/**
 * The first-run guide's progress: one step name ("plan", "done"), nothing from the ledger, so
 * it is stored plainly under its own key. "모든 데이터 삭제" leaves it, and the privacy notice says so.
 */
export const guideStorage: StateStorage = {
  getItem: (name) => AsyncStorage.getItem(name),
  setItem: (name, value) => AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};
export const isEncryptedAtRest = Platform.OS !== 'web';
