import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { guideStorage, ledgerStorage } from '@/services/storage';

import { STORE_NAME } from './ledger';

/**
 * When the last backup file was made: one timestamp and nothing from the ledger, so it is
 * stored plainly under its own key, apart from the ledger's schema. "모든 데이터 삭제"
 * leaves it, because the files it counts still exist outside the app.
 */
type BackupStatus = { lastBackupAt: string | null; hydrated: boolean };

export const useBackupStatus = create<BackupStatus>()(
  persist((): BackupStatus => ({ lastBackupAt: null, hydrated: false }), {
    name: 'naite-backup',
    version: 1,
    storage: createJSONStorage(() => guideStorage),
    partialize: (s) => ({ lastBackupAt: s.lastBackupAt }),
    merge: (persisted, current) => {
      const at = (persisted as { lastBackupAt?: unknown } | undefined)?.lastBackupAt;
      return { ...current, lastBackupAt: typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? at : null };
    },
    onRehydrateStorage: () => () => {
      useBackupStatus.setState({ hydrated: true });
    },
  }),
);

export const markBackedUp = (at: Date) => useBackupStatus.setState({ lastBackupAt: at.toISOString() });

/**
 * The ledger as it was before the last 불러오기, as a plain backup document, kept beside the
 * ledger (encrypted on device, like the ledger) under the ledger's name so "모든 데이터 삭제"
 * removes it with the other copies. One at a time: the next 불러오기 replaces it.
 */
const SAFETY_COPY = `${STORE_NAME}.before-restore`;

export const safetyCopy = {
  write: (text: string) => Promise.resolve(ledgerStorage.setItem(SAFETY_COPY, text)),
  read: async () => (await ledgerStorage.getItem(SAFETY_COPY)) ?? null,
  remove: () => Promise.resolve(ledgerStorage.removeItem(SAFETY_COPY)),
};
