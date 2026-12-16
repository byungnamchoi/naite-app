// The signed-in session while the app runs: the ID token in memory, refreshed with the refresh
// token a few minutes before it expires (or at once when a server refused it). One refresh at a
// time; callers that ask meanwhile wait for the same one. Only the refresh token, the uid and the
// email are kept on the device (credentials.ts); the ID token never is.

import { SyncFailure } from '@/domain/sync/engine';

import type { AuthClient, Session } from './auth';
import { AuthFailure } from './auth';

export type StoredSession = Pick<Session, 'uid' | 'email' | 'refreshToken'>;

const EARLY_MS = 5 * 60_000;

export type SessionTokens = {
  /** A working ID token. Throws SyncFailure: `auth` when the session has ended, `offline`, or `server`. */
  token: (force: boolean) => Promise<string>;
  stored: () => StoredSession;
};

/** `onRotate`: Firebase sent a new refresh token; keep it in place of the old one. */
export function sessionTokens(
  auth: AuthClient,
  start: Session | StoredSession,
  onRotate: (s: StoredSession) => void,
  now: () => number = Date.now,
): SessionTokens {
  let current: Session = 'idToken' in start ? start : { ...start, idToken: '', expiresAt: 0 };
  let refreshing: Promise<Session> | null = null;
  const refresh = async () => {
    refreshing ??= auth.refresh(current).finally(() => {
      refreshing = null;
    });
    try {
      const next = await refreshing;
      if (next.refreshToken !== current.refreshToken) onRotate({ uid: next.uid, email: next.email, refreshToken: next.refreshToken });
      current = next;
    } catch (e) {
      if (!(e instanceof AuthFailure)) throw new SyncFailure('server');
      throw new SyncFailure(e.problem === 'session-ended' ? 'auth' : e.problem === 'offline' ? 'offline' : 'server');
    }
  };
  return {
    token: async (force) => {
      if (force || current.expiresAt - now() < EARLY_MS) await refresh();
      return current.idToken;
    },
    stored: () => ({ uid: current.uid, email: current.email, refreshToken: current.refreshToken }),
  };
}
