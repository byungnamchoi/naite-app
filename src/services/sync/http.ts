// The one way the sync clients reach the network: HTTPS (plain HTTP only to an emulator host on
// this machine), no cookies, a time limit and a size limit. The answer comes back as its status
// and its parsed JSON (null when the body is not JSON) for the client to read; a request that
// gets no answer throws SyncFailure('offline'). Nothing here logs a URL, a header or a body:
// they carry the API key, tokens and ciphertext.

import { SyncFailure } from '@/domain/sync/engine';

export type HttpRequest = {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  /** The longest answer accepted, in characters. */
  maxChars: number;
  timeoutMs: number;
};

export type HttpAnswer = { status: number; json: unknown };

/** How the clients send a request; the tests pass their own. */
export type Transport = (req: HttpRequest) => Promise<HttpAnswer>;

/** `plainHosts`: host:port pairs that may be reached over http (the emulators), none in a release build. */
export function fetchTransport(plainHosts: readonly string[], fetchImpl: typeof fetch = fetch): Transport {
  const allowed = (url: string) => {
    if (url.startsWith('https://')) return true;
    const m = /^http:\/\/([^/]+)\//.exec(url);
    return m !== null && plainHosts.includes(m[1]);
  };
  return async (req) => {
    // A programming error, not a network one: refuse before anything is sent.
    if (!allowed(req.url)) throw new SyncFailure('server');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    let res: Response;
    let text: string;
    try {
      res = await fetchImpl(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body,
        signal: controller.signal,
        credentials: 'omit',
      });
      text = await res.text();
    } catch {
      throw new SyncFailure('offline');
    } finally {
      clearTimeout(timer);
    }
    if (text.length > req.maxChars) throw new SyncFailure('server');
    let json: unknown = null;
    try {
      json = text === '' ? null : JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json };
  };
}
