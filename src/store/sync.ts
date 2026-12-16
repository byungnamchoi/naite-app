// The app's sync controller, built only when this build has sync (EXPO_PUBLIC_NAITE_SYNC=firebase).
// Without it `syncController` is null: nothing here runs, nothing is read from the device, and no
// request is sent. With it, signed out, it reads the stored session once and sends nothing.

import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { CAN, SOURCES } from '@/config/data-sources';
import type { FirebaseConfig } from '@/config/data-sources';
import type { SharedLedger } from '@/domain/sync/shared';
import type { SyncState } from '@/domain/sync/status';
import type { LedgerData } from '@/domain/types';
import { backupCrypto } from '@/services/backup-crypto';
import { flushLedgerWrites } from '@/services/storage';
import { firebaseAuth } from '@/services/sync/auth';
import { credentialVault } from '@/services/sync/credentials';
import { deviceSyncStore } from '@/services/sync/device-state';
import { endpointsFor } from '@/services/sync/endpoints';
import { firestoreServer } from '@/services/sync/firestore';
import { fetchTransport } from '@/services/sync/http';
import { ko } from '@/strings/ko';

import { ledgerData, onLedgerReplaced, STORE_NAME, useLedger } from './ledger';
import type { SyncController, SyncLedger } from './sync-controller';
import { createSyncController } from './sync-controller';

/** The parts of the ledger sync shares, by reference: a change to any of them is worth a run. */
const sharedRefs = (s: LedgerData): readonly unknown[] => {
  const keys: (keyof SharedLedger)[] = ['entries', 'plans', 'instruments', 'quotes', 'categories', 'tags', 'favorites'];
  return [...keys.map((k) => s[k]), s.settings.openingCashKRW, s.settings.projection];
};

function appLedger(): SyncLedger {
  // Set while a run puts its result in place, so that change does not ask for another run.
  let applying = false;
  return {
    read: () => ledgerData(useLedger.getState()),
    apply: async (next) => {
      applying = true;
      try {
        useLedger.setState(next(ledgerData(useLedger.getState())));
      } finally {
        applying = false;
      }
      await flushLedgerWrites(STORE_NAME);
    },
    onSharedChange: (listener) =>
      useLedger.subscribe((s, prev) => {
        if (applying || !s.hydrated || !prev.hydrated) return;
        const [a, b] = [sharedRefs(s), sharedRefs(prev)];
        if (a.some((x, i) => x !== b[i])) listener();
      }),
    onReplaced: onLedgerReplaced,
    clearAll: () => useLedger.getState().clearAll(),
  };
}

function appController(firebase: FirebaseConfig): SyncController {
  const ep = endpointsFor(firebase);
  const send = fetchTransport(ep.plainHosts);
  return createSyncController({
    auth: firebaseAuth(ep, send),
    serverFor: (uid, token) => firestoreServer(ep, uid, token, send),
    vault: credentialVault,
    device: deviceSyncStore(ko.builtinCategory),
    ledger: appLedger(),
    crypto: backupCrypto,
    names: ko.builtinCategory,
    now: () => new Date(),
    later: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
  });
}

export const syncController: SyncController | null = CAN.sync && SOURCES.sync !== 'off' ? appController(SOURCES.sync.firebase) : null;

/** A build without sync: signed out, and it never changes. */
const offStore = createStore<{ state: SyncState }>(() => ({ state: { phase: 'signedOut', ended: false } }));

/** What the sync screen shows. */
export function useSyncState(): SyncState {
  return useStore(syncController?.store ?? offStore, (s) => s.state);
}

/** Signed in with the data key: changes here reach the server and the other devices. */
export const useSyncing = () => useSyncState().phase === 'ready';
