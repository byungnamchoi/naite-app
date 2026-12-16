// The device's sync records (src/domain/sync/device.ts) on disk: the base and the journal each
// under its own key, stored like the ledger (encrypted on iOS and Android, ledgerStorage), so a
// large ledger is never one oversized row. The time of the last successful run is kept plainly:
// it is only a date.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { decodeBase, decodeJournal, encodeBase, encodeJournal } from '@/domain/sync/device';
import type { DeviceSyncState } from '@/domain/sync/engine';
import type { CategoryNames } from '@/domain/taxonomy';
import { flushLedgerWrites, ledgerStorage } from '@/services/storage';

const BASE = 'naite-sync.base';
const JOURNAL = 'naite-sync.journal';
const SYNCED_AT = 'naite-sync.synced-at';

export interface DeviceSyncStore extends DeviceSyncState {
  readSyncedAt(): Promise<string | null>;
  writeSyncedAt(at: string): Promise<void>;
  /** Forgets the base and the journal, so the next run merges as a first sync. */
  forget(): Promise<void>;
}

const put = async (name: string, value: string | null) => {
  if (value === null) await ledgerStorage.removeItem(name);
  else await ledgerStorage.setItem(name, value);
  // Resolve only once it is on disk: the run's order of steps depends on it.
  await flushLedgerWrites(name);
};

export function deviceSyncStore(names: CategoryNames, now: () => Date = () => new Date()): DeviceSyncStore {
  return {
    readBase: async () => decodeBase(await ledgerStorage.getItem(BASE), names, now()),
    writeBase: (base) => put(BASE, encodeBase(base)),
    readJournal: async () => decodeJournal(await ledgerStorage.getItem(JOURNAL), names, now()),
    writeJournal: (journal) => put(JOURNAL, journal ? encodeJournal(journal) : null),
    readSyncedAt: async () => {
      const at = await AsyncStorage.getItem(SYNCED_AT).catch(() => null);
      return at && !Number.isNaN(Date.parse(at)) ? at : null;
    },
    writeSyncedAt: (at) => AsyncStorage.setItem(SYNCED_AT, at),
    forget: async () => {
      await put(JOURNAL, null);
      await put(BASE, null);
      await AsyncStorage.removeItem(SYNCED_AT);
    },
  };
}
