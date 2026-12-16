// Where the sync clients send their requests, from the build's Firebase configuration
// (src/config/data-sources.ts): Google's servers, or the local Firebase emulators, which take the
// same paths under their own host.

import type { FirebaseConfig } from '@/config/data-sources';

export type FirebaseEndpoints = {
  apiKey: string;
  projectId: string;
  /** Firebase Authentication: accounts:signUp and the rest, under it. */
  identity: string;
  /** Token refresh. */
  secureToken: string;
  /** Cloud Firestore's REST API (v1). */
  firestore: string;
  /** Hosts that may be reached over plain HTTP: the emulators, when the build uses them. */
  plainHosts: string[];
};

export function endpointsFor(c: FirebaseConfig): FirebaseEndpoints {
  const e = c.emulator;
  return {
    apiKey: c.apiKey,
    projectId: c.projectId,
    identity: e ? `http://${e.auth}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1',
    secureToken: e ? `http://${e.auth}/securetoken.googleapis.com/v1` : 'https://securetoken.googleapis.com/v1',
    firestore: e ? `http://${e.firestore}/v1` : 'https://firestore.googleapis.com/v1',
    plainHosts: e ? [e.auth, e.firestore] : [],
  };
}
