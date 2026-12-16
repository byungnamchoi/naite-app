// A stand-in for Firebase Authentication and Cloud Firestore at the HTTP level, for tests and for
// trying the sync screen without a Firebase project (scripts/fake-firebase.mjs serves it). It
// answers the requests the clients in src/services/sync send, in the shapes the REST APIs use,
// and enforces what the security rules (firestore.rules) and Firestore's commit do: a token
// reaches only users/{its uid}/..., preconditions hold or nothing is written, writes are all or
// nothing. It is not Firebase: it checks what this app relies on, not everything Firebase checks.

import { SyncFailure } from '@/domain/sync/engine';

import type { HttpAnswer, HttpRequest, Transport } from '../http';

type Rec = Record<string, unknown>;
type Doc = { fields: Rec; createTime: string; updateTime: string };
type User = { uid: string; email: string; password: string };

const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const json = (status: number, body: unknown): HttpAnswer => ({ status, json: body });
const authError = (message: string) =>
  json(400, { error: { code: 400, message, errors: [{ message, domain: 'global', reason: 'invalid' }] } });
const fsError = (status: number, code: string, message = code) => json(status, { error: { code: status, message, status: code } });

/** The largest value this stand-in stores per document, as Firestore counts a bytes field: its raw length. */
const DOC_LIMIT = 1_048_576;

export class FakeFirebase {
  readonly apiKey: string;
  readonly projectId: string;
  users = new Map<string, User>();
  docs = new Map<string, Doc>();
  /** Every request, as method and path without the query (no tokens, no bodies). */
  log: string[] = [];
  resetMails: string[] = [];
  /** Every request fails as if the network were down. */
  offline = false;
  /** ID tokens issued so far stop working (as when an hour passes); refresh tokens still work. */
  expireIdTokens = () => this.idTokens.clear();
  private idTokens = new Map<string, string>();
  private refreshTokens = new Map<string, string>();
  private clock = 0;
  private serial = 0;

  constructor(opts: { apiKey?: string; projectId?: string } = {}) {
    this.apiKey = opts.apiKey ?? 'fake-api-key-0123456789';
    this.projectId = opts.projectId ?? 'naite-fake';
  }

  private time = () => new Date(Date.UTC(2026, 11, 16, 0, 0, 0, ++this.clock)).toISOString().replace('Z', '000Z');
  private token = (kind: string) => `${kind}-${++this.serial}-${Math.random().toString(36).slice(2)}`;

  private session(u: User) {
    const idToken = this.token('id');
    const refreshToken = this.token('refresh');
    this.idTokens.set(idToken, u.uid);
    this.refreshTokens.set(refreshToken, u.uid);
    return { idToken, refreshToken };
  }

  /** The transport the clients use: endpoints as endpointsFor gives them for an emulator at these hosts. */
  transport(authHost = '127.0.0.1:9099', firestoreHost = '127.0.0.1:8080'): Transport {
    return async (req) => {
      if (this.offline) throw new SyncFailure('offline');
      const url = new URL(req.url);
      this.log.push(`${req.method} ${url.pathname}`);
      if (url.host === authHost) return this.auth(url, req);
      if (url.host === firestoreHost && url.pathname.startsWith('/v1/')) return this.firestore(url, req);
      return json(404, null);
    };
  }

  // ---- Authentication ----

  private auth(url: URL, req: HttpRequest): HttpAnswer {
    if (url.searchParams.get('key') !== this.apiKey)
      return json(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } });
    if (url.pathname === '/securetoken.googleapis.com/v1/token') {
      const form = new URLSearchParams(req.body ?? '');
      const uid = this.refreshTokens.get(form.get('refresh_token') ?? '');
      if (form.get('grant_type') !== 'refresh_token' || !uid) return authError('INVALID_REFRESH_TOKEN');
      const user = this.users.get(uid);
      if (!user) return authError('USER_NOT_FOUND');
      const idToken = this.token('id');
      this.idTokens.set(idToken, uid);
      return json(200, {
        access_token: idToken,
        expires_in: '3600',
        token_type: 'Bearer',
        refresh_token: form.get('refresh_token'),
        id_token: idToken,
        user_id: uid,
        project_id: '000000000000',
      });
    }
    const op = /^\/identitytoolkit\.googleapis\.com\/v1\/accounts:(\w+)$/.exec(url.pathname)?.[1];
    const body: Rec = (() => {
      try {
        const x: unknown = JSON.parse(req.body ?? '');
        return isRec(x) ? x : {};
      } catch {
        return {};
      }
    })();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const byEmail = [...this.users.values()].find((u) => u.email === email);
    const signedIn = (u: User) =>
      json(200, {
        kind: 'identitytoolkit#VerifyPasswordResponse',
        localId: u.uid,
        email: u.email,
        displayName: '',
        registered: true,
        expiresIn: '3600',
        ...this.session(u),
      });
    switch (op) {
      case 'signUp': {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return authError('INVALID_EMAIL');
        if (byEmail) return authError('EMAIL_EXISTS');
        if (password.length < 6) return authError('WEAK_PASSWORD : Password should be at least 6 characters');
        const user = { uid: `uid${String(++this.serial).padStart(25, '0')}`, email, password };
        this.users.set(user.uid, user);
        return signedIn(user);
      }
      case 'signInWithPassword':
        return byEmail && byEmail.password === password ? signedIn(byEmail) : authError('INVALID_LOGIN_CREDENTIALS');
      case 'sendOobCode':
        if (body.requestType !== 'PASSWORD_RESET' || !email) return authError('INVALID_REQ_TYPE');
        // Email enumeration protection: the same answer whether or not the address has an account.
        if (byEmail) this.resetMails.push(email);
        return json(200, { kind: 'identitytoolkit#GetOobConfirmationCodeResponse', email });
      case 'delete': {
        const uid = this.idTokens.get(typeof body.idToken === 'string' ? body.idToken : '');
        if (!uid) return authError('INVALID_ID_TOKEN');
        this.users.delete(uid);
        for (const [t, u] of [...this.refreshTokens]) if (u === uid) this.refreshTokens.delete(t);
        return json(200, { kind: 'identitytoolkit#DeleteAccountResponse' });
      }
      default:
        return json(404, null);
    }
  }

  // ---- Firestore ----

  private firestore(url: URL, req: HttpRequest): HttpAnswer {
    const bearer = /^Bearer (.+)$/.exec(req.headers?.Authorization ?? '')?.[1] ?? '';
    const uid = this.idTokens.get(bearer);
    if (!uid) return fsError(401, 'UNAUTHENTICATED', 'Request had invalid authentication credentials.');
    const root = `projects/${this.projectId}/databases/(default)/documents`;
    const path = decodeURIComponent(url.pathname.slice('/v1/'.length));
    const own = (name: string) => name.startsWith(`${root}/users/${uid}/`);
    const body = (() => {
      try {
        const x: unknown = JSON.parse(req.body ?? 'null');
        return isRec(x) ? x : null;
      } catch {
        return null;
      }
    })();

    if (req.method === 'POST' && path === `${root}:batchGet`) {
      const names = Array.isArray(body?.documents) ? body.documents.filter((n): n is string => typeof n === 'string') : [];
      if (!names.every(own)) return fsError(403, 'PERMISSION_DENIED', 'Missing or insufficient permissions.');
      const readTime = this.time();
      return json(
        200,
        names.map((name) => {
          const d = this.docs.get(name);
          return d ? { found: { name, ...d }, readTime } : { missing: name, readTime };
        }),
      );
    }

    if (req.method === 'POST' && path === `${root}:commit`) return this.commit(body, own);

    if (req.method === 'GET') {
      if (!own(`${path}/`) && !own(path)) return fsError(403, 'PERMISSION_DENIED', 'Missing or insufficient permissions.');
      const doc = this.docs.get(path);
      if (doc) return json(200, { name: path, ...doc });
      // A collection: list its documents (names only when a mask asks for no real field).
      const prefix = `${path}/`;
      const children = [...this.docs.entries()].filter(([n]) => n.startsWith(prefix) && !n.slice(prefix.length).includes('/'));
      if (children.length > 0 || url.searchParams.has('pageSize')) {
        const mask = url.searchParams.getAll('mask.fieldPaths');
        const size = Number(url.searchParams.get('pageSize') ?? 100);
        const start = Number(url.searchParams.get('pageToken') ?? 0);
        const page = children.slice(start, start + size).map(([name, d]) => ({
          name,
          fields: mask.length > 0 ? Object.fromEntries(Object.entries(d.fields).filter(([k]) => mask.includes(k))) : d.fields,
          createTime: d.createTime,
          updateTime: d.updateTime,
        }));
        const next = start + size < children.length ? { nextPageToken: String(start + size) } : {};
        return json(200, page.length > 0 ? { documents: page, ...next } : {});
      }
      return fsError(404, 'NOT_FOUND', `No document to update: ${path}`);
    }
    return json(404, null);
  }

  private commit(body: Rec | null, own: (name: string) => boolean): HttpAnswer {
    const writes = Array.isArray(body?.writes) ? body.writes : null;
    if (!writes || writes.length > 500) return fsError(400, 'INVALID_ARGUMENT');
    const next = new Map(this.docs);
    const time = this.time();
    const results: Rec[] = [];
    for (const w of writes) {
      if (!isRec(w)) return fsError(400, 'INVALID_ARGUMENT');
      const name = typeof w.delete === 'string' ? w.delete : isRec(w.update) && typeof w.update.name === 'string' ? w.update.name : null;
      if (!name || !own(name)) return fsError(403, 'PERMISSION_DENIED', 'Missing or insufficient permissions.');
      const existing = next.get(name);
      const pre = isRec(w.currentDocument) ? w.currentDocument : null;
      if (pre?.exists === false && existing) return fsError(409, 'ALREADY_EXISTS', `Document already exists: ${name}`);
      if (pre?.exists === true && !existing) return fsError(404, 'NOT_FOUND', `No document to update: ${name}`);
      if (typeof pre?.updateTime === 'string' && existing?.updateTime !== pre.updateTime)
        return fsError(400, 'FAILED_PRECONDITION', 'the stored version does not match the required base version.');
      if (typeof w.delete === 'string') {
        next.delete(name);
        results.push({});
        continue;
      }
      const fields = isRec(w.update) && isRec(w.update.fields) ? w.update.fields : {};
      if (rawSize(fields) > DOC_LIMIT) return fsError(400, 'INVALID_ARGUMENT', 'Document exceeds the maximum size.');
      next.set(name, { fields, createTime: existing?.createTime ?? time, updateTime: time });
      results.push({ updateTime: time });
    }
    this.docs = next;
    return json(200, { writeResults: results, commitTime: time });
  }
}

/** Roughly how Firestore sizes a document's fields: strings and bytes by their raw length. */
function rawSize(fields: Rec): number {
  let n = 0;
  for (const [k, v] of Object.entries(fields)) {
    n += k.length + 1;
    if (isRec(v) && typeof v.bytesValue === 'string') n += Math.floor((v.bytesValue.length * 3) / 4);
    else n += JSON.stringify(v).length;
  }
  return n;
}
