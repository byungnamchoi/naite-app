// Firebase Authentication over its REST API: email and password only. Every answer is checked
// here before it is used; an answer that does not fit is a `server` failure, never a guess.
// Another sign-in method (Apple, Google) would be one more function returning a Session through
// accounts:signInWithIdp; nothing past this file depends on how the user signed in.
//
// The API key in each URL is the project's Web API key, which is public by design; the password
// is sent only to accounts:signUp and accounts:signInWithPassword, over HTTPS, and never kept.

import { SyncFailure } from '@/domain/sync/engine';

import type { FirebaseEndpoints } from './endpoints';
import type { Transport } from './http';

/** A signed-in account. `expiresAt`: when `idToken` stops working, in ms since the epoch. */
export type Session = { uid: string; email: string; idToken: string; refreshToken: string; expiresAt: number };

/**
 * Why an auth step failed, as the screen tells it. `invalid-credentials`: wrong email or password
 * (the project's email enumeration protection gives one answer for both). `session-ended`: the
 * refresh token no longer works (password changed, account deleted or disabled). `recent-login`:
 * the step needs a fresh sign-in. `not-allowed`: email sign-in is not turned on in the project.
 */
export type AuthProblem =
  | 'email-exists'
  | 'invalid-credentials'
  | 'invalid-email'
  | 'weak-password'
  | 'too-many'
  | 'session-ended'
  | 'recent-login'
  | 'not-allowed'
  | 'offline'
  | 'server';

export class AuthFailure extends Error {
  // A plain field, not a parameter property: scripts load this file with Node's type stripping.
  readonly problem: AuthProblem;
  constructor(problem: AuthProblem) {
    super(problem);
    this.problem = problem;
  }
}

export interface AuthClient {
  signUp(email: string, password: string): Promise<Session>;
  signIn(email: string, password: string): Promise<Session>;
  /** A new ID token for the session's refresh token. */
  refresh(session: Pick<Session, 'uid' | 'email' | 'refreshToken'>): Promise<Session>;
  /** Asks Firebase to mail a reset link. Resolves the same whether or not the address has an account. */
  sendPasswordReset(email: string): Promise<void>;
  /** Deletes the account. `idToken` must be fresh (signed in within the last few minutes). */
  deleteAccount(idToken: string): Promise<void>;
}

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max = 4096): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;
/** Seconds, as Firebase sends them: a decimal string ("3600"), between a minute and a day. */
const seconds = (x: unknown): number | null => {
  const n = typeof x === 'string' && /^\d{1,6}$/.test(x) ? Number(x) : NaN;
  return n >= 60 && n <= 86_400 ? n : null;
};

const bad = () => new AuthFailure('server');

/** accounts:signUp and accounts:signInWithPassword → a Session. */
export function parseSignInAnswer(json: unknown, now: number): Session {
  if (!isRec(json)) throw bad();
  const { localId, email, idToken, refreshToken, expiresIn } = json;
  const ttl = seconds(expiresIn);
  if (!str(localId, 128) || !str(email, 320) || !str(idToken, 8192) || !str(refreshToken, 4096) || ttl === null) throw bad();
  return { uid: localId, email, idToken, refreshToken, expiresAt: now + ttl * 1000 };
}

/** securetoken token → a Session, for the account it was asked for (another uid is refused). */
export function parseRefreshAnswer(json: unknown, asked: Pick<Session, 'uid' | 'email'>, now: number): Session {
  if (!isRec(json)) throw bad();
  const { id_token, refresh_token, expires_in, user_id } = json;
  const ttl = seconds(expires_in);
  if (!str(id_token, 8192) || !str(refresh_token, 4096) || user_id !== asked.uid || ttl === null) throw bad();
  return { uid: asked.uid, email: asked.email, idToken: id_token, refreshToken: refresh_token, expiresAt: now + ttl * 1000 };
}

const CODES: Record<string, AuthProblem> = {
  EMAIL_EXISTS: 'email-exists',
  INVALID_LOGIN_CREDENTIALS: 'invalid-credentials',
  INVALID_PASSWORD: 'invalid-credentials',
  EMAIL_NOT_FOUND: 'invalid-credentials',
  INVALID_EMAIL: 'invalid-email',
  MISSING_EMAIL: 'invalid-email',
  WEAK_PASSWORD: 'weak-password',
  MISSING_PASSWORD: 'weak-password',
  // When the project enforces a password policy (Authentication → Settings → Password policy).
  PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'weak-password',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'too-many',
  TOKEN_EXPIRED: 'session-ended',
  INVALID_REFRESH_TOKEN: 'session-ended',
  USER_NOT_FOUND: 'session-ended',
  USER_DISABLED: 'session-ended',
  INVALID_ID_TOKEN: 'session-ended',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'recent-login',
  OPERATION_NOT_ALLOWED: 'not-allowed',
  PASSWORD_LOGIN_DISABLED: 'not-allowed',
};

/**
 * An error answer → what to tell the user. Firebase sends `{ error: { message: "CODE" } }`, some
 * codes with a reason after " : " ("WEAK_PASSWORD : Password should be at least 6 characters").
 */
export function authProblemOf(json: unknown): AuthProblem {
  const message = isRec(json) && isRec(json.error) ? json.error.message : undefined;
  if (typeof message !== 'string') return 'server';
  return CODES[message.split(' : ')[0].trim()] ?? 'server';
}

const AUTH_MAX_CHARS = 64_000;
const AUTH_TIMEOUT_MS = 15_000;

export function firebaseAuth(ep: FirebaseEndpoints, send: Transport, now: () => number = Date.now): AuthClient {
  const key = encodeURIComponent(ep.apiKey);
  const call = async (url: string, body: string, contentType: string) => {
    let answer;
    try {
      answer = await send({
        url,
        method: 'POST',
        headers: { 'Content-Type': contentType, Accept: 'application/json' },
        body,
        maxChars: AUTH_MAX_CHARS,
        timeoutMs: AUTH_TIMEOUT_MS,
      });
    } catch (e) {
      throw new AuthFailure(e instanceof SyncFailure && e.problem === 'offline' ? 'offline' : 'server');
    }
    if (answer.status < 200 || answer.status > 299) throw new AuthFailure(authProblemOf(answer.json));
    return answer.json;
  };
  const accounts = (op: string, body: Rec) => call(`${ep.identity}/accounts:${op}?key=${key}`, JSON.stringify(body), 'application/json');
  const signInWith = async (op: 'signUp' | 'signInWithPassword', email: string, password: string) =>
    parseSignInAnswer(await accounts(op, { email, password, returnSecureToken: true }), now());

  return {
    signUp: (email, password) => signInWith('signUp', email, password),
    signIn: (email, password) => signInWith('signInWithPassword', email, password),
    refresh: async (s) => {
      const body = `grant_type=refresh_token&refresh_token=${encodeURIComponent(s.refreshToken)}`;
      const json = await call(`${ep.secureToken}/token?key=${key}`, body, 'application/x-www-form-urlencoded');
      return parseRefreshAnswer(json, s, now());
    },
    sendPasswordReset: async (email) => {
      await accounts('sendOobCode', { requestType: 'PASSWORD_RESET', email });
    },
    deleteAccount: async (idToken) => {
      await accounts('delete', { idToken });
    },
  };
}
