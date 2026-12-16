// What the sync screen shows, as one state machine: signed out, signed in but waiting for the
// sync passphrase, or ready (with how the last run went). Every change goes through
// syncTransition; an event that does not fit the state is ignored, so a run that finishes after
// the user signed out cannot bring the account back on screen.

import type { SyncProblem } from './engine';

export type Account = { uid: string; email: string };

/**
 * What a signed-in device still needs. `checking`: asking the server whether the account has a
 * passphrase. `create`: it has none, this device sets it. `enter`: another device set it.
 * `changed`: it was set anew on another device, so the one this device held no longer opens the
 * data. `unreachable`: the server could not be asked.
 */
export type KeyNeed = 'checking' | 'create' | 'enter' | 'changed' | 'unreachable';

export type SyncStatus = { kind: 'idle' } | { kind: 'syncing' } | { kind: 'offline' } | { kind: 'error'; problem: SyncProblem };

export type SyncState =
  | { phase: 'starting' }
  /** `ended`: the session ended without the user signing out (password changed, account deleted elsewhere). */
  | { phase: 'signedOut'; ended: boolean }
  | { phase: 'needsKey'; account: Account; need: KeyNeed }
  /** `conflicts`: records the last run found changed differently on both sides; this device's version was kept. */
  | { phase: 'ready'; account: Account; status: SyncStatus; syncedAt: string | null; conflicts: number };

export type SyncEvent =
  | { type: 'restored'; account: Account | null; hasKey: boolean; syncedAt: string | null }
  | { type: 'signedIn'; account: Account }
  | { type: 'keyNeeded'; need: 'create' | 'enter' | 'unreachable' }
  | { type: 'keyReady'; syncedAt: string | null }
  | { type: 'syncStarted' }
  | { type: 'synced'; at: string; conflicts: number }
  | { type: 'syncFailed'; problem: SyncProblem }
  | { type: 'signedOut'; ended: boolean };

export const initialSyncState: SyncState = { phase: 'starting' };

export function syncTransition(s: SyncState, e: SyncEvent): SyncState {
  switch (e.type) {
    case 'restored':
      if (s.phase !== 'starting') return s;
      if (!e.account) return { phase: 'signedOut', ended: false };
      return e.hasKey
        ? { phase: 'ready', account: e.account, status: { kind: 'idle' }, syncedAt: e.syncedAt, conflicts: 0 }
        : { phase: 'needsKey', account: e.account, need: 'checking' };
    case 'signedIn':
      return s.phase === 'signedOut' ? { phase: 'needsKey', account: e.account, need: 'checking' } : s;
    case 'keyNeeded':
      return s.phase === 'needsKey' ? { ...s, need: e.need } : s;
    case 'keyReady':
      return s.phase === 'needsKey'
        ? { phase: 'ready', account: s.account, status: { kind: 'idle' }, syncedAt: e.syncedAt, conflicts: 0 }
        : s;
    case 'syncStarted':
      return s.phase === 'ready' ? { ...s, status: { kind: 'syncing' } } : s;
    case 'synced':
      return s.phase === 'ready' ? { ...s, status: { kind: 'idle' }, syncedAt: e.at, conflicts: e.conflicts } : s;
    case 'syncFailed':
      if (s.phase === 'starting' || s.phase === 'signedOut') return s;
      if (e.problem === 'auth') return { phase: 'signedOut', ended: true };
      if (s.phase === 'needsKey') return { ...s, need: 'unreachable' };
      if (e.problem === 'other-key') return { phase: 'needsKey', account: s.account, need: 'changed' };
      return { ...s, status: e.problem === 'offline' ? { kind: 'offline' } : { kind: 'error', problem: e.problem } };
    case 'signedOut':
      return s.phase === 'starting' ? s : { phase: 'signedOut', ended: e.ended };
  }
}

/** Signed in with a data key: the only state in which a run may start. */
export const canSync = (s: SyncState): s is Extract<SyncState, { phase: 'ready' }> => s.phase === 'ready' && s.status.kind !== 'syncing';
