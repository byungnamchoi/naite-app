// The one way price and rate clients reach the network: HTTPS only, no cookies, a time limit
// and a size limit. Errors carry only a kind (PriceError), never the URL or the body.

import { PriceError } from './provider';

const TIMEOUT_MS = 8000;
const MAX_BODY_CHARS = 200_000;

/** `headers`: what the request adds to the platform's own; a client that needs none passes `{}`. */
export async function fetchJson(url: string, headers: Record<string, string> = { Accept: 'application/json' }): Promise<unknown> {
  if (!url.startsWith('https://')) throw new PriceError('network');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers, credentials: 'omit' });
    if (res.status === 404) throw new PriceError('not_found');
    if (!res.ok) throw new PriceError('network');
    const text = await res.text();
    if (text.length > MAX_BODY_CHARS) throw new PriceError('bad_response');
    try {
      return JSON.parse(text);
    } catch {
      throw new PriceError('bad_response');
    }
  } catch (e) {
    if (e instanceof PriceError) throw e;
    throw new PriceError(controller.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}
