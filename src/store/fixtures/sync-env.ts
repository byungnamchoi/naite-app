// Test fixtures: one simulated device for the sync controller, against a FakeFirebase. Its ledger,
// credentials and sync records live in memory; timers run only when the test says so.

import { NAMES } from '@/domain/fixtures/names';
import type { SyncBase, SyncJournal } from '@/domain/sync/engine';
import type { DataKey } from '@/domain/sync/envelope';
import { testCrypto } from '@/domain/sync/fixtures/memory';
import { emptyLedgerData } from '@/domain/taxonomy';
import type { LedgerData } from '@/domain/types';
import type { CredentialVault } from '@/services/sync/credentials';
import type { DeviceSyncStore } from '@/services/sync/device-state';
import { firebaseAuth } from '@/services/sync/auth';
import { endpointsFor } from '@/services/sync/endpoints';
import { firestoreServer } from '@/services/sync/firestore';
import type { FakeFirebase } from '@/services/sync/fixtures/fake-firebase';
import type { StoredSession } from '@/services/sync/session';

import type { SyncEnv } from '../sync-controller';
import { createSyncController } from '../sync-controller';

export function simulatedDevice(fake: FakeFirebase, data: LedgerData = emptyLedgerData(NAMES)) {
  const ep = endpointsFor({
    apiKey: fake.apiKey,
    projectId: fake.projectId,
    location: 'asia-northeast3',
    emulator: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' },
  });
  const send = fake.transport();
  const device = {
    data,
    session: null as StoredSession | null,
    key: null as { uid: string; key: DataKey } | null,
    base: null as SyncBase | null,
    journal: null as SyncJournal | null,
    syncedAt: null as string | null,
    timers: [] as { fn: () => void; ms: number; live: boolean }[],
  };
  const shared = new Set<() => void>();
  const replaced = new Set<() => void>();

  const vault: CredentialVault = {
    readSession: async () => device.session,
    writeSession: async (s) => {
      device.session = { uid: s.uid, email: s.email, refreshToken: s.refreshToken };
    },
    readKey: async (uid) => (device.key?.uid === uid ? device.key.key : null),
    writeKey: async (uid, key) => {
      device.key = { uid, key };
    },
    clearKey: async () => {
      device.key = null;
    },
    clear: async () => {
      device.key = null;
      device.session = null;
    },
  };
  const store: DeviceSyncStore = {
    readBase: async () => device.base,
    writeBase: async (b) => {
      device.base = b;
    },
    readJournal: async () => device.journal,
    writeJournal: async (j) => {
      device.journal = j;
    },
    readSyncedAt: async () => device.syncedAt,
    writeSyncedAt: async (at) => {
      device.syncedAt = at;
    },
    forget: async () => {
      device.base = device.journal = null;
      device.syncedAt = null;
    },
  };
  const env: SyncEnv = {
    auth: firebaseAuth(ep, send),
    serverFor: (uid, token) => firestoreServer(ep, uid, token, send),
    vault,
    device: store,
    ledger: {
      read: () => device.data,
      apply: async (next) => {
        device.data = next(device.data);
      },
      onSharedChange: (l) => (shared.add(l), () => shared.delete(l)),
      onReplaced: (l) => (replaced.add(l), () => replaced.delete(l)),
      clearAll: () => {
        device.data = emptyLedgerData(NAMES);
        replaced.forEach((l) => l());
      },
    },
    crypto: testCrypto,
    names: NAMES,
    now: () => new Date('2026-12-16T09:00:00.000Z'),
    later: (fn, ms) => {
      const t = { fn, ms, live: true };
      device.timers.push(t);
      return () => {
        t.live = false;
      };
    },
  };
  const controller = createSyncController(env);
  return {
    device,
    controller,
    state: () => controller.store.getState().state,
    /** An edit made on this device, as the ledger store reports it. */
    edit: (f: (d: LedgerData) => LedgerData) => {
      device.data = f(device.data);
      shared.forEach((l) => l());
    },
    /** A whole-ledger replacement (불러오기, 샘플 데이터). */
    replace: (d: LedgerData) => {
      device.data = d;
      replaced.forEach((l) => l());
    },
    /** Runs the timers that are due, as if `ms` passed. */
    runTimers: async (ms: number) => {
      const due = device.timers.filter((t) => t.live && t.ms <= ms);
      device.timers = device.timers.filter((t) => !due.includes(t));
      for (const t of due) t.fn();
      await new Promise((r) => setTimeout(r, 0));
    },
  };
}

/** Lets fire-and-forget work (a run started by an action) finish. */
export const settled = async (ms = 0) => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, ms));
};
