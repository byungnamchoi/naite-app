import { describe, expect, it } from 'vitest';

import type { AuthProblem } from './auth';
import { AuthFailure, authProblemOf, firebaseAuth, parseRefreshAnswer, parseSignInAnswer } from './auth';
import { endpointsFor } from './endpoints';
import { FakeFirebase } from './fixtures/fake-firebase';
import type { HttpRequest } from './http';

// Answers in the shapes the Firebase Auth REST reference documents (no Firebase project was used:
// the values are made up). expiresIn is a string of seconds there.
const SIGN_IN = {
  kind: 'identitytoolkit#VerifyPasswordResponse',
  localId: 'tRcfmLH7o2XrNELi2pDPDdBfV2l1',
  email: 'someone@example.com',
  displayName: '',
  idToken: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Im1hZGUtdXAifQ.e30.c2ln',
  registered: true,
  refreshToken: 'AMf-vBxmadeupRefreshToken',
  expiresIn: '3600',
};
const REFRESH = {
  expires_in: '3600',
  token_type: 'Bearer',
  refresh_token: 'AMf-vBxmadeupRefreshToken2',
  id_token: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Im1hZGUtdXAifQ.e30.c2lnMg',
  user_id: 'tRcfmLH7o2XrNELi2pDPDdBfV2l1',
  project_id: '000000000000',
};
const NOW = Date.parse('2026-12-16T00:00:00Z');

const problemOf = (f: () => unknown): AuthProblem | 'ok' => {
  try {
    f();
    return 'ok';
  } catch (e) {
    return e instanceof AuthFailure ? e.problem : ('other' as AuthProblem);
  }
};

describe('parseSignInAnswer', () => {
  it('reads the account, both tokens and when the ID token expires', () => {
    expect(parseSignInAnswer(SIGN_IN, NOW)).toEqual({
      uid: SIGN_IN.localId,
      email: SIGN_IN.email,
      idToken: SIGN_IN.idToken,
      refreshToken: SIGN_IN.refreshToken,
      expiresAt: NOW + 3_600_000,
    });
  });

  it.each([
    ['not an object', 'ok'],
    ['no uid', { ...SIGN_IN, localId: undefined }],
    ['an empty ID token', { ...SIGN_IN, idToken: '' }],
    ['a number for expiresIn', { ...SIGN_IN, expiresIn: 3600 }],
    ['an expiry of a year', { ...SIGN_IN, expiresIn: '31536000' }],
    ['no refresh token', { ...SIGN_IN, refreshToken: null }],
  ])('refuses %s as a server failure', (_, json) => {
    expect(problemOf(() => parseSignInAnswer(json, NOW))).toBe('server');
  });
});

describe('parseRefreshAnswer', () => {
  it('reads the snake_case answer for the account asked about', () => {
    const asked = { uid: REFRESH.user_id, email: SIGN_IN.email };
    expect(parseRefreshAnswer(REFRESH, asked, NOW)).toMatchObject({
      idToken: REFRESH.id_token,
      refreshToken: REFRESH.refresh_token,
      expiresAt: NOW + 3_600_000,
    });
  });

  it('refuses tokens for another account', () => {
    expect(problemOf(() => parseRefreshAnswer(REFRESH, { uid: 'someone-else', email: 'x@example.com' }, NOW))).toBe('server');
  });
});

describe('authProblemOf', () => {
  it.each([
    ['EMAIL_EXISTS', 'email-exists'],
    ['INVALID_LOGIN_CREDENTIALS', 'invalid-credentials'],
    ['WEAK_PASSWORD : Password should be at least 6 characters', 'weak-password'],
    ['PASSWORD_DOES_NOT_MEET_REQUIREMENTS : Missing password requirements: [Password must contain at least 8 characters]', 'weak-password'],
    ['TOO_MANY_ATTEMPTS_TRY_LATER : Access to this account has been temporarily disabled', 'too-many'],
    ['INVALID_REFRESH_TOKEN', 'session-ended'],
    ['USER_NOT_FOUND', 'session-ended'],
    ['CREDENTIAL_TOO_OLD_LOGIN_AGAIN', 'recent-login'],
    ['OPERATION_NOT_ALLOWED', 'not-allowed'],
    ['SOMETHING_NEW', 'server'],
  ] as const)('%s → %s', (message, problem) => {
    expect(authProblemOf({ error: { code: 400, message, errors: [] } })).toBe(problem);
  });

  it('is a server failure for an answer that is not Firebase error JSON', () => {
    expect(authProblemOf(null)).toBe('server');
    expect(authProblemOf('<html>')).toBe('server');
  });
});

describe('the requests', () => {
  const fake = new FakeFirebase({ apiKey: 'AIzaTestKeyNotReal_0123456789abcdefghij' });
  const ep = endpointsFor({
    apiKey: fake.apiKey,
    projectId: fake.projectId,
    location: 'asia-northeast3',
    emulator: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' },
  });
  const sent: HttpRequest[] = [];
  const transport = fake.transport();
  const auth = firebaseAuth(
    ep,
    (req) => (sent.push(req), transport(req)),
    () => NOW,
  );

  it('signs up, signs in, refreshes, asks for a reset mail and deletes the account', async () => {
    const created = await auth.signUp('someone@example.com', 'correct horse battery');
    expect(created.email).toBe('someone@example.com');
    await expect(auth.signUp('someone@example.com', 'another one')).rejects.toMatchObject({ problem: 'email-exists' });
    await expect(auth.signIn('someone@example.com', 'wrong')).rejects.toMatchObject({ problem: 'invalid-credentials' });
    const session = await auth.signIn('someone@example.com', 'correct horse battery');
    expect(session.uid).toBe(created.uid);
    const refreshed = await auth.refresh(session);
    expect(refreshed.idToken).not.toBe(session.idToken);
    await auth.sendPasswordReset('someone@example.com');
    await auth.sendPasswordReset('nobody@example.com');
    expect(fake.resetMails).toEqual(['someone@example.com']);
    await auth.deleteAccount(refreshed.idToken);
    await expect(auth.refresh(session)).rejects.toMatchObject({ problem: 'session-ended' });
  });

  it('sends the password only to the two sign-in calls, as JSON over the configured host, never in a URL', () => {
    for (const r of sent) {
      expect(r.url).not.toContain('correct');
      expect(r.method).toBe('POST');
    }
    const withPassword = sent.filter((r) => r.body?.includes('correct horse battery')).map((r) => new URL(r.url).pathname);
    expect([...new Set(withPassword)].sort()).toEqual([
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword',
      '/identitytoolkit.googleapis.com/v1/accounts:signUp',
    ]);
    const refresh = sent.find((r) => r.url.includes('securetoken'));
    expect(refresh?.headers?.['Content-Type']).toBe('application/x-www-form-urlencoded');
  });

  it('uses Google hosts over HTTPS without the emulators', () => {
    const prod = endpointsFor({ apiKey: 'k', projectId: 'naite-test', location: 'asia-northeast3', emulator: null });
    expect(prod).toEqual({
      apiKey: 'k',
      projectId: 'naite-test',
      identity: 'https://identitytoolkit.googleapis.com/v1',
      secureToken: 'https://securetoken.googleapis.com/v1',
      firestore: 'https://firestore.googleapis.com/v1',
      plainHosts: [],
    });
  });

  it('says offline when nothing answers', async () => {
    fake.offline = true;
    await expect(auth.signIn('someone@example.com', 'x')).rejects.toMatchObject({ problem: 'offline' });
    fake.offline = false;
  });
});
