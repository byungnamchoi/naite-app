// Sync while the app runs: the signed-in session, the data key, when a run starts, and what the
// sync screen shows (one SyncState, through syncTransition). Everything it touches comes in
// through SyncEnv, so the tests drive two of these against the Firebase stand-in; src/store/sync.ts
// wires the real ones, and only in a build that has sync.
//
// Runs: after sign-in or unlock, when the app comes to the foreground, a few seconds after a change
// to what sync shares, on 지금 동기화, and every minute while offline. One run at a time; asking
// during a run queues one more. Signing out first waits for a run in progress, and a run started
// before cannot change the ledger after it (the epoch moves on).

import { createStore } from 'zustand/vanilla';

import type { BackupCrypto } from '@/domain/backup';
import type { LocalLedger, SyncProblem, SyncServer } from '@/domain/sync/engine';
import { changePassphrase, keyStatus, runSync, setUpKey, SyncFailure, unlockKey } from '@/domain/sync/engine';
import type { DataKey } from '@/domain/sync/envelope';
import type { Account, SyncEvent, SyncState } from '@/domain/sync/status';
import { initialSyncState, syncTransition } from '@/domain/sync/status';
import type { CategoryNames } from '@/domain/taxonomy';
import type { AuthClient, AuthProblem, Session } from '@/services/sync/auth';
import { AuthFailure } from '@/services/sync/auth';
import type { CredentialVault } from '@/services/sync/credentials';
import type { DeviceSyncStore } from '@/services/sync/device-state';
import type { SessionTokens, StoredSession } from '@/services/sync/session';
import { sessionTokens } from '@/services/sync/session';

/** The ledger as sync sees it. */
export interface SyncLedger extends LocalLedger {
  /** After a change to what sync shares, not one a run made. Returns the unsubscribe. */
  onSharedChange(listener: () => void): () => void;
  /** After the whole ledger was replaced (모든 데이터 삭제, 샘플 데이터, 불러오기). */
  onReplaced(listener: () => void): () => void;
  /** 모든 데이터 삭제, for signing out without keeping this device's records. */
  clearAll(): void;
}

export type SyncEnv = {
  auth: AuthClient;
  serverFor: (uid: string, token: (force: boolean) => Promise<string>) => SyncServer;
  vault: CredentialVault;
  device: DeviceSyncStore;
  ledger: SyncLedger;
  crypto: BackupCrypto;
  names: CategoryNames;
  now: () => Date;
  /** Calls `fn` after `ms`; returns the cancel. */
  later: (fn: () => void, ms: number) => () => void;
};

/** What an action tells its form. */
export type SyncActionResult = 'ok' | AuthProblem | SyncProblem | 'wrong-passphrase' | 'key-exists' | 'key-missing';

export const CHANGE_DELAY_MS = 4000;
export const OFFLINE_RETRY_MS = 60_000;

const syncProblemOf = (e: unknown): SyncProblem => (e instanceof SyncFailure ? e.problem : 'server');
const resultOf = (e: unknown): SyncActionResult => (e instanceof AuthFailure ? e.problem : syncProblemOf(e));

export function createSyncController(env: SyncEnv) {
  const store = createStore<{ state: SyncState }>(() => ({ state: initialSyncState }));
  const get = () => store.getState().state;
  const dispatch = (e: SyncEvent) => store.setState({ state: syncTransition(get(), e) });
  const account = (): Account | null => {
    const s = get();
    return s.phase === 'needsKey' || s.phase === 'ready' ? s.account : null;
  };

  let tokens: SessionTokens | null = null;
  let server: SyncServer | null = null;
  let dataKey: DataKey | null = null;
  /** Moves on at every sign-in and sign-out; work from an earlier epoch is dropped. */
  let epoch = 0;
  let running: Promise<void> | null = null;
  let again = false;
  let cancelRetry: (() => void) | null = null;
  let cancelChange: (() => void) | null = null;
  let started = false;
  /** While the account is being deleted: no run starts. */
  let paused = false;

  const stopTimers = () => {
    cancelRetry?.();
    cancelChange?.();
    cancelRetry = cancelChange = null;
  };

  const begin = (start: Session | StoredSession) => {
    epoch++;
    tokens = sessionTokens(
      env.auth,
      start,
      (s) => void env.vault.writeSession(s).catch(() => undefined),
      () => env.now().getTime(),
    );
    server = env.serverFor(start.uid, tokens.token);
  };

  /** Ends the session on this device. `wait`: let a run in progress finish first (not from inside one). */
  const end = async (ended: boolean, wait: boolean) => {
    epoch++;
    stopTimers();
    if (wait && running) await running.catch(() => undefined);
    tokens = server = dataKey = null;
    await env.vault.clear().catch(() => undefined);
    dispatch({ type: 'signedOut', ended });
  };

  const failed = (e: unknown): SyncActionResult => {
    const r = resultOf(e);
    if (r === 'auth' || r === 'session-ended') void end(true, false);
    return r;
  };

  /** Whether the account has a passphrase yet: decides between 만들기 and 입력. */
  const checkKey = async (keepChanged = false) => {
    const my = epoch;
    if (!server) return;
    try {
      const k = await keyStatus(server);
      if (my !== epoch) return;
      if (k.kind === 'none') dispatch({ type: 'keyNeeded', need: 'create' });
      else if (!keepChanged) dispatch({ type: 'keyNeeded', need: 'enter' });
    } catch (e) {
      if (my !== epoch) return;
      if (syncProblemOf(e) === 'auth') return void end(true, false);
      if (!keepChanged) dispatch({ type: 'keyNeeded', need: 'unreachable' });
    }
  };

  const keyReady = async (uid: string, key: DataKey) => {
    dataKey = key;
    await env.vault.writeKey(uid, key);
    dispatch({ type: 'keyReady', syncedAt: await env.device.readSyncedAt() });
    void syncNow();
  };

  const runOnce = async () => {
    const my = epoch;
    const who = account();
    if (!who || !dataKey || !server) return;
    const ledger: LocalLedger = {
      read: env.ledger.read,
      apply: async (next) => {
        if (my !== epoch) throw new SyncFailure('auth');
        await env.ledger.apply(next);
      },
    };
    dispatch({ type: 'syncStarted' });
    const outcome = await runSync({
      uid: who.uid,
      dataKey,
      server,
      device: env.device,
      ledger,
      crypto: env.crypto,
      names: env.names,
      now: env.now,
    });
    if (my !== epoch) return;
    if (outcome.kind === 'synced') {
      const at = env.now().toISOString();
      await env.device.writeSyncedAt(at).catch(() => undefined);
      dispatch({ type: 'synced', at, conflicts: outcome.conflicts });
      return;
    }
    dispatch({ type: 'syncFailed', problem: outcome.problem });
    if (outcome.problem === 'auth') void end(true, false);
    else if (outcome.problem === 'offline') {
      cancelRetry ??= env.later(() => {
        cancelRetry = null;
        void syncNow();
      }, OFFLINE_RETRY_MS);
    } else if (outcome.problem === 'other-key') {
      dataKey = null;
      await env.vault.clearKey().catch(() => undefined);
      await checkKey(true);
    }
  };

  /** Starts a run, or queues one more after the run in progress. */
  const syncNow = (): Promise<void> => {
    if (running) {
      again = true;
      return running;
    }
    if (paused || get().phase !== 'ready' || !dataKey) return Promise.resolve();
    cancelRetry?.();
    cancelRetry = null;
    running = (async () => {
      try {
        do {
          again = false;
          await runOnce();
        } while (again && get().phase === 'ready');
      } finally {
        running = null;
      }
    })();
    return running;
  };

  const signInWith = async (how: 'signUp' | 'signIn', email: string, password: string): Promise<SyncActionResult> => {
    if (get().phase !== 'signedOut') return 'server';
    let session: Session;
    try {
      session = await env.auth[how](email.trim(), password);
      await env.vault.writeSession(session);
    } catch (e) {
      return resultOf(e);
    }
    begin(session);
    dispatch({ type: 'signedIn', account: { uid: session.uid, email: session.email } });
    void checkKey();
    return 'ok';
  };

  return {
    store,

    /** Reads the stored session, once, after the ledger has loaded. Signed out, it sends nothing. */
    start: async () => {
      if (started) return;
      started = true;
      env.ledger.onSharedChange(() => {
        if (get().phase !== 'ready') return;
        cancelChange?.();
        cancelChange = env.later(() => {
          cancelChange = null;
          void syncNow();
        }, CHANGE_DELAY_MS);
      });
      // Replaced while not syncing: the base no longer describes how this ledger came to be, so
      // the next sign-in merges as a first sync instead of reading the replacement as deletions.
      env.ledger.onReplaced(() => {
        if (get().phase !== 'ready') void env.device.forget().catch(() => undefined);
      });
      const stored = await env.vault.readSession();
      if (!stored) return dispatch({ type: 'restored', account: null, hasKey: false, syncedAt: null });
      begin(stored);
      dataKey = await env.vault.readKey(stored.uid);
      const syncedAt = await env.device.readSyncedAt();
      dispatch({ type: 'restored', account: { uid: stored.uid, email: stored.email }, hasKey: dataKey !== null, syncedAt });
      if (dataKey) void syncNow();
      else void checkKey();
    },

    signUp: (email: string, password: string) => signInWith('signUp', email, password),
    signIn: (email: string, password: string) => signInWith('signIn', email, password),

    resetPassword: async (email: string): Promise<SyncActionResult> => {
      try {
        await env.auth.sendPasswordReset(email.trim());
        return 'ok';
      } catch (e) {
        return resultOf(e);
      }
    },

    /** The account's first passphrase. 'key-exists': another device set one first; enter that one. */
    setPassphrase: async (passphrase: string): Promise<SyncActionResult> => {
      const who = account();
      const my = epoch;
      if (get().phase !== 'needsKey' || !who || !server) return 'server';
      try {
        const key = await setUpKey(server, passphrase, who.uid, env.crypto);
        if (my !== epoch) return 'server';
        if (key === 'exists') {
          dispatch({ type: 'keyNeeded', need: 'enter' });
          return 'key-exists';
        }
        await keyReady(who.uid, key);
        return 'ok';
      } catch (e) {
        return failed(e);
      }
    },

    /** Opens the account's data key. Nothing on the device changes when the passphrase is wrong. */
    unlock: async (passphrase: string): Promise<SyncActionResult> => {
      const who = account();
      const my = epoch;
      if (get().phase !== 'needsKey' || !who || !server) return 'server';
      try {
        const key = await unlockKey(server, passphrase, who.uid, env.crypto);
        if (my !== epoch) return 'server';
        if (key === 'wrong') return 'wrong-passphrase';
        if (key === 'missing') {
          dispatch({ type: 'keyNeeded', need: 'create' });
          return 'key-missing';
        }
        await keyReady(who.uid, key);
        return 'ok';
      } catch (e) {
        return failed(e);
      }
    },

    changePassphrase: async (passphrase: string): Promise<SyncActionResult> => {
      const who = account();
      if (get().phase !== 'ready' || !who || !server || !dataKey) return 'server';
      try {
        const r = await changePassphrase(server, dataKey, passphrase, who.uid, env.crypto);
        if (r === 'other-key') {
          dispatch({ type: 'syncFailed', problem: 'other-key' });
          dataKey = null;
          await env.vault.clearKey();
          await checkKey(true);
          return 'other-key';
        }
        return 'ok';
      } catch (e) {
        return failed(e);
      }
    },

    /**
     * The passphrase is forgotten: deletes the account's sync data on the server and starts it
     * again under a new passphrase from this device's records. Other devices are asked for the
     * new passphrase and then merge their records in; nothing on a device is deleted.
     */
    startOver: async (passphrase: string): Promise<SyncActionResult> => {
      const who = account();
      const my = epoch;
      if (get().phase !== 'needsKey' || !who || !server) return 'server';
      try {
        await server.deleteAll();
        await env.device.forget();
        const key = await setUpKey(server, passphrase, who.uid, env.crypto);
        if (my !== epoch) return 'server';
        if (key === 'exists') {
          dispatch({ type: 'keyNeeded', need: 'enter' });
          return 'key-exists';
        }
        await keyReady(who.uid, key);
        return 'ok';
      } catch (e) {
        return failed(e);
      }
    },

    syncNow,

    /** Asks the server again whether the account has a passphrase (after it could not be reached). */
    recheckKey: () => (get().phase === 'needsKey' ? checkKey() : Promise.resolve()),

    /** The app came to the foreground. */
    onForeground: () => {
      if (get().phase === 'ready') void syncNow();
    },

    /** `keepRecords`: leave this device's ledger (and the base, so a later sign-in merges correctly). */
    signOut: async (keepRecords: boolean) => {
      await end(false, true);
      if (!keepRecords) {
        await env.device.forget().catch(() => undefined);
        env.ledger.clearAll();
      }
    },

    /**
     * Deletes the account's sync data, then the account. `password` signs in again first: Firebase
     * deletes an account only right after a sign-in, and it confirms this is the owner. This
     * device's records stay.
     */
    deleteAccount: async (password: string): Promise<SyncActionResult> => {
      const who = account();
      if (!who) return 'server';
      paused = true;
      try {
        const fresh = await env.auth.signIn(who.email, password);
        if (fresh.uid !== who.uid) return 'server';
        const t = sessionTokens(
          env.auth,
          fresh,
          () => undefined,
          () => env.now().getTime(),
        );
        stopTimers();
        if (running) await running.catch(() => undefined);
        await env.serverFor(fresh.uid, t.token).deleteAll();
        await env.auth.deleteAccount(fresh.idToken);
      } catch (e) {
        return resultOf(e);
      } finally {
        paused = false;
      }
      await end(false, false);
      await env.device.forget().catch(() => undefined);
      return 'ok';
    },
  };
}

export type SyncController = ReturnType<typeof createSyncController>;
