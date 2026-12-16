// Where this build gets prices, reference exchange rates and instrument search from, whether
// the KRX listing ships with it, and whether it can sync. Chosen at build time with
// EXPO_PUBLIC_NAITE_* environment variables (README "가격과 시세 출처 설정", "기기 간 동기화");
// unset means the defaults below: the user types prices, reference rates come from Frankfurter
// while 환율 자동으로 받기 is on, search stays on the device, and there is no sync. Pure
// TypeScript with no imports: the app, the tests and scripts/build-site.mjs read the same file,
// so the legal pages describe the same build.

/** What a remote source can be asked for. */
export type Slot = 'quotes' | 'fx' | 'search' | 'sync';

/**
 * `unofficial`: an undocumented endpoint whose terms do not allow this use, so it is for
 * development and personal builds only and a store build refuses it (assertReleasable).
 * `public`: a documented public API whose terms allow this use, in any build.
 */
export type Access = 'unofficial' | 'public';

type ProviderSpec = {
  /** Named in 시세·데이터 안내, 개인정보 처리방침 and 상표 안내. */
  name: string;
  access: Access;
  serves: readonly Slot[];
  /** Where requests go, for the privacy policy. */
  host: string;
};

/**
 * Every remote source the app can talk to. Adding one is an entry here plus its client in
 * src/services/prices/clients.ts (the compiler asks for it once the entry serves a slot).
 */
export const PROVIDERS = {
  // Development and personal use only, never a store build: Yahoo's terms forbid this automated access.
  'yahoo-unofficial': {
    name: 'Yahoo Finance',
    access: 'unofficial',
    serves: ['quotes', 'search'],
    host: 'query1.finance.yahoo.com',
  },
  // Reference rates blended from central banks (frankfurter.dev): no key, use in apps allowed,
  // including paid ones; attribution appreciated, not required (checked 2026-12-09).
  frankfurter: {
    name: 'Frankfurter',
    access: 'public',
    serves: ['fx'],
    host: 'api.frankfurter.dev',
  },
  // Sign-in (Firebase Authentication) and end-to-end encrypted sync (Cloud Firestore) through
  // their REST APIs, in a Firebase project the operator owns (src/services/sync).
  firebase: {
    name: 'Google Firebase',
    access: 'public',
    serves: ['sync'],
    host: 'identitytoolkit.googleapis.com, securetoken.googleapis.com, firestore.googleapis.com',
  },
} as const satisfies Record<string, ProviderSpec>;

export type ProviderId = keyof typeof PROVIDERS;
/** The providers that can fill `S`, derived from the registry. */
export type ProviderFor<S extends Slot> = {
  [K in ProviderId]: S extends (typeof PROVIDERS)[K]['serves'][number] ? K : never;
}[ProviderId];

export type Remote<S extends Slot> = { provider: ProviderFor<S> };

/**
 * Where Cloud Firestore keeps the data, as the console names the location, and the country it is
 * in (for the privacy policy's 국외 이전 notice). The location is fixed when the database is made.
 */
export const FIRESTORE_LOCATIONS = {
  'asia-northeast3': 'KR',
  'asia-northeast1': 'JP',
  'asia-northeast2': 'JP',
  'asia-east1': 'TW',
  'asia-southeast1': 'SG',
  nam5: 'US',
  'us-central1': 'US',
  'us-east1': 'US',
  'us-west1': 'US',
  eur3: 'EU',
  'europe-west3': 'DE',
} as const;
export type FirestoreLocation = keyof typeof FIRESTORE_LOCATIONS;
export type Country = (typeof FIRESTORE_LOCATIONS)[FirestoreLocation];

/**
 * The Firebase project's web configuration: the Web API key (public by design: it names the
 * project, and the security rules in firestore.rules decide access), the project id, and where
 * Firestore keeps the data. `emulator`: the local Firebase emulators (or the test fakes) instead
 * of Google's servers, over plain HTTP, for development builds only.
 */
export type FirebaseConfig = {
  apiKey: string;
  projectId: string;
  location: FirestoreLocation;
  emulator: { auth: string; firestore: string } | null;
};

export type SyncSource = Remote<'sync'> & { firebase: FirebaseConfig };

export type DataSources = {
  /** `manual`: the user types every price, nothing is fetched. */
  quotes: 'manual' | Remote<'quotes'>;
  /** `manual`: no reference rates; the user types the USD/KRW rate (or a USD trade's rate is used). */
  fx: 'manual' | Remote<'fx'>;
  /** `off`: instrument search covers only what ships with the app. */
  search: 'off' | Remote<'search'>;
  /** Whether assets/data/krx-listing.json is in the build at all. */
  krxListing: boolean;
  /** `off`: records stay on the device; no sign-in and no sync screen. */
  sync: 'off' | SyncSource;
};

/**
 * No variables set, and the store build: prices typed by hand, reference rates from Frankfurter
 * (the only request, and only while 환율 자동으로 받기 is on), search on the device only, the
 * KRX listing included.
 */
export const DEFAULT_SOURCES: DataSources = {
  quotes: 'manual',
  fx: { provider: 'frankfurter' },
  search: 'off',
  krxListing: true,
  sync: 'off',
};

/** No request at all: every slot local. What an unreadable value falls back to, field by field. */
export const LOCAL_SOURCES: DataSources = { quotes: 'manual', fx: 'manual', search: 'off', krxListing: true, sync: 'off' };

const yahoo = { provider: 'yahoo-unofficial' } as const;

/**
 * Development and personal use only: prices and search from Yahoo, as the app worked before
 * prices became manual. Turned on only by setting both variables to yahoo-unofficial.
 */
export const PERSONAL_YAHOO_SOURCES: DataSources = { ...DEFAULT_SOURCES, quotes: yahoo, search: yahoo };

/**
 * `store`: a build for the App Store or Google Play (the production EAS profile sets
 * EXPO_PUBLIC_NAITE_RELEASE=store). `personal`: development and the user's own installs.
 */
export type Release = 'store' | 'personal';

/** The raw variables, as strings or unset. */
export type RawSources = {
  quotes?: string;
  fx?: string;
  search?: string;
  krxListing?: string;
  release?: string;
  sync?: string;
  firebaseApiKey?: string;
  firebaseProjectId?: string;
  firebaseLocation?: string;
  firebaseAuthEmulator?: string;
  firebaseFirestoreEmulator?: string;
};

/**
 * The variables, each read by its full literal name: Expo replaces exactly these expressions
 * with their values when it bundles, so a release build carries the values, not a lookup.
 */
export const envSources = (): RawSources => ({
  quotes: process.env.EXPO_PUBLIC_NAITE_QUOTES,
  fx: process.env.EXPO_PUBLIC_NAITE_FX,
  search: process.env.EXPO_PUBLIC_NAITE_SEARCH,
  krxListing: process.env.EXPO_PUBLIC_NAITE_KRX_LISTING,
  release: process.env.EXPO_PUBLIC_NAITE_RELEASE,
  sync: process.env.EXPO_PUBLIC_NAITE_SYNC,
  firebaseApiKey: process.env.EXPO_PUBLIC_NAITE_FIREBASE_API_KEY,
  firebaseProjectId: process.env.EXPO_PUBLIC_NAITE_FIREBASE_PROJECT_ID,
  firebaseLocation: process.env.EXPO_PUBLIC_NAITE_FIREBASE_LOCATION,
  firebaseAuthEmulator: process.env.EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR,
  firebaseFirestoreEmulator: process.env.EXPO_PUBLIC_NAITE_FIREBASE_FIRESTORE_EMULATOR,
});

const isProvider = (x: string): x is ProviderId => Object.prototype.hasOwnProperty.call(PROVIDERS, x);

function parseRemote<S extends Slot>(slot: S, value: string): Remote<S> | string {
  if (!isProvider(value)) return `${value} is not a known source (${Object.keys(PROVIDERS).join(', ')})`;
  const spec: ProviderSpec = PROVIDERS[value];
  return spec.serves.includes(slot) ? { provider: value as ProviderFor<S> } : `${value} does not provide ${slot}`;
}

export type ParsedSources = { sources: DataSources; release: Release; errors: string[] };

const API_KEY_RE = /^[A-Za-z0-9_-]{10,100}$/;
/** Firebase project ids: 6 to 30 lowercase letters, digits and hyphens, starting with a letter. */
const PROJECT_ID_RE = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
/** An emulator on this machine (or the Android emulator's alias for it), as host:port. */
const EMULATOR_RE = /^(127\.0\.0\.1|localhost|10\.0\.2\.2):\d{2,5}$/;
const isLocation = (x: string): x is FirestoreLocation => Object.prototype.hasOwnProperty.call(FIRESTORE_LOCATIONS, x);

/**
 * EXPO_PUBLIC_NAITE_SYNC=firebase with its EXPO_PUBLIC_NAITE_FIREBASE_* values, or off. Sync is
 * on only when asked for by name and every value reads; anything missing or unreadable is an
 * error and leaves sync off. The FIREBASE_* values alone turn nothing on.
 */
function parseSync(raw: RawSources, errors: string[]): DataSources['sync'] {
  const v = raw.sync?.trim();
  if (!v || v === 'off') return 'off';
  const r = parseRemote('sync', v);
  if (typeof r === 'string') {
    errors.push(`EXPO_PUBLIC_NAITE_SYNC: ${r}`);
    return 'off';
  }
  const before = errors.length;
  const need = (name: string, value: string | undefined, ok: (x: string) => boolean, rule: string) => {
    const x = value?.trim() ?? '';
    if (!ok(x))
      errors.push(`EXPO_PUBLIC_NAITE_FIREBASE_${name}: ${x ? `${rule}, not "${x}"` : 'required with EXPO_PUBLIC_NAITE_SYNC=firebase'}`);
    return x;
  };
  const apiKey = need('API_KEY', raw.firebaseApiKey, (x) => API_KEY_RE.test(x), 'use the Web API key from the project settings');
  const projectId = need('PROJECT_ID', raw.firebaseProjectId, (x) => PROJECT_ID_RE.test(x), 'use the Firebase project id');
  const location = need('LOCATION', raw.firebaseLocation, isLocation, `use one of ${Object.keys(FIRESTORE_LOCATIONS).join(', ')}`);
  const [auth, firestore] = [raw.firebaseAuthEmulator?.trim(), raw.firebaseFirestoreEmulator?.trim()];
  if (auth || firestore) {
    need('AUTH_EMULATOR', auth, (x) => EMULATOR_RE.test(x), 'use host:port on this machine, set with FIRESTORE_EMULATOR');
    need('FIRESTORE_EMULATOR', firestore, (x) => EMULATOR_RE.test(x), 'use host:port on this machine, set with AUTH_EMULATOR');
  }
  if (errors.length > before) return 'off';
  return {
    provider: r.provider,
    firebase: { apiKey, projectId, location: location as FirestoreLocation, emulator: auth && firestore ? { auth, firestore } : null },
  };
}

/**
 * Reads the variables into a DataSources. Unset fields take the default. A field that cannot be
 * read is an error and falls back to its manual / off value, so a typo never turns on a request
 * nobody asked for. The listing follows the bundler's rule exactly: present unless exactly "off".
 * An unreadable release counts as `store`, the stricter of the two.
 */
export function parseSources(raw: RawSources): ParsedSources {
  const errors: string[] = [];
  const pick = <S extends Slot, L extends 'manual' | 'off'>(
    slot: S,
    value: string | undefined,
    local: L,
    fallback: L | Remote<S>,
  ): L | Remote<S> => {
    const v = value?.trim();
    if (!v) return fallback;
    if (v === local) return local;
    const r = parseRemote(slot, v);
    if (typeof r === 'string') {
      errors.push(`EXPO_PUBLIC_NAITE_${slot.toUpperCase()}: ${r}`);
      return local;
    }
    return r;
  };
  // Exact match, no trimming: src/services/instruments/listing.ts tests the raw value the same way.
  const listing = raw.krxListing;
  if (listing && listing !== 'on' && listing !== 'off') errors.push(`EXPO_PUBLIC_NAITE_KRX_LISTING: use on or off, not "${listing}"`);
  const rel = raw.release?.trim();
  if (rel && rel !== 'store' && rel !== 'personal') errors.push(`EXPO_PUBLIC_NAITE_RELEASE: use store or personal, not "${rel}"`);
  return {
    sources: {
      quotes: pick('quotes', raw.quotes, 'manual', DEFAULT_SOURCES.quotes),
      fx: pick('fx', raw.fx, 'manual', DEFAULT_SOURCES.fx),
      search: pick('search', raw.search, 'off', DEFAULT_SOURCES.search),
      krxListing: listing !== 'off',
      sync: parseSync(raw, errors),
    },
    release: !rel || rel === 'personal' ? 'personal' : 'store',
    errors,
  };
}

/**
 * Each unofficial source in `s`, as the variable that turned it on, and sync pointed at local
 * emulators. Empty when a store build may ship it.
 */
export function storeProblems(s: DataSources): string[] {
  const slots = [
    ['QUOTES', s.quotes],
    ['FX', s.fx],
    ['SEARCH', s.search],
    ['SYNC', s.sync],
  ] as const;
  const unofficial = slots.flatMap(([name, v]) =>
    typeof v !== 'string' && PROVIDERS[v.provider].access === 'unofficial'
      ? [`EXPO_PUBLIC_NAITE_${name}=${v.provider} is for development and personal use only`]
      : [],
  );
  const emulator =
    s.sync !== 'off' && s.sync.firebase.emulator
      ? ['EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR and _FIRESTORE_EMULATOR are for development only']
      : [];
  return [...unofficial, ...emulator];
}

/**
 * Stops a store build that would use an unofficial source: it throws when this module loads, so
 * the app fails at start (and scripts/build-site.mjs at once) instead of shipping it.
 */
export function assertReleasable(s: DataSources, release: Release): void {
  const problems = release === 'store' ? storeProblems(s) : [];
  if (problems.length > 0)
    throw new Error(`Store build (EXPO_PUBLIC_NAITE_RELEASE=store) with an unofficial or development-only source:\n${problems.join('\n')}`);
}

/** What the app may do in this build. Screens ask these, never which provider is set. */
export type Capabilities = {
  /** Fetch instrument prices: refresh button, pull to refresh, refresh on open, a first price for a new instrument. */
  fetchQuotes: boolean;
  /** Fetch reference exchange rates, while the user keeps 환율 자동으로 받기 on (Settings.autoFx). */
  fetchFx: boolean;
  /** Send Latin search text to a remote search, and confirm a typed code by fetching its price. */
  searchRemotely: boolean;
  krxListing: boolean;
  /** Offer sign-in and sync (설정 → 동기화). Signed out, sync makes no request. */
  sync: boolean;
  /** Any request at all can leave the device. */
  network: boolean;
};

export function capabilities(s: DataSources): Capabilities {
  const fetchQuotes = s.quotes !== 'manual';
  const fetchFx = s.fx !== 'manual';
  const searchRemotely = s.search !== 'off';
  const sync = s.sync !== 'off';
  return {
    fetchQuotes,
    fetchFx,
    searchRemotely,
    krxListing: s.krxListing,
    sync,
    network: fetchQuotes || fetchFx || searchRemotely || sync,
  };
}

/**
 * What one remote source receives from the device. `fxCodes`: only while 환율 자동으로 받기 is on.
 * `account` (the email address and password) and `sealedRecords`: only while signed in to sync.
 */
export type Sent = 'symbols' | 'searchText' | 'fxCodes' | 'account' | 'sealedRecords';
export type Recipient = { name: string; access: Access; host: string; sends: Sent[] };

/** Who receives what, one entry per source in the order first used; empty when nothing leaves. */
export function recipients(s: DataSources): Recipient[] {
  const out = new Map<ProviderId, Recipient>();
  const add = (r: Remote<Slot>, sent: Sent) => {
    const spec: ProviderSpec = PROVIDERS[r.provider];
    const entry = out.get(r.provider) ?? { name: spec.name, access: spec.access, host: spec.host, sends: [] };
    entry.sends.push(sent);
    out.set(r.provider, entry);
  };
  if (s.quotes !== 'manual') add(s.quotes, 'symbols');
  if (s.fx !== 'manual') add(s.fx, 'fxCodes');
  if (s.search !== 'off') add(s.search, 'searchText');
  if (s.sync !== 'off') {
    add(s.sync, 'account');
    add(s.sync, 'sealedRecords');
  }
  return [...out.values()];
}

/** The KRX listing's facts the notices quote, when it ships. */
export type ListingFacts = { date: string; source: string; count: number };

/** What the notices say about sync: who keeps the account and the sealed records, and where. */
export type SyncFacts = { name: string; location: FirestoreLocation; country: Country };

/** Everything the notices say about data sources, so their text follows the build. */
export type SourceFacts = {
  quotes: { name: string; access: Access } | null;
  fx: { name: string; access: Access } | null;
  search: { name: string } | null;
  listing: ListingFacts | null;
  /** The hand-made US list, which ships in every build. */
  usCount: number;
  recipients: Recipient[];
  /** null: this build has no sync, and the notices say records never leave the device. */
  sync: SyncFacts | null;
};

export function sourceFacts(s: DataSources, listing: ListingFacts | null, usCount: number): SourceFacts {
  const named = (r: Remote<Slot>) => ({ name: PROVIDERS[r.provider].name, access: PROVIDERS[r.provider].access });
  return {
    quotes: s.quotes === 'manual' ? null : named(s.quotes),
    fx: s.fx === 'manual' ? null : named(s.fx),
    search: s.search === 'off' ? null : { name: PROVIDERS[s.search.provider].name },
    listing: s.krxListing ? listing : null,
    usCount,
    recipients: recipients(s),
    sync:
      s.sync === 'off'
        ? null
        : {
            name: PROVIDERS[s.sync.provider].name,
            location: s.sync.firebase.location,
            country: FIRESTORE_LOCATIONS[s.sync.firebase.location],
          },
  };
}

/**
 * One line for logs, e.g. "quotes=manual fx=frankfurter search=off listing=on", followed by
 * " sync=firebase(<project>, <location>)" when sync is on.
 */
export function describeSources(s: DataSources): string {
  const r = (x: 'manual' | 'off' | Remote<Slot>) => (typeof x === 'string' ? x : x.provider);
  const f = s.sync === 'off' ? null : s.sync.firebase;
  const sync = f ? ` sync=${r(s.sync)}(${f.projectId}, ${f.location}${f.emulator ? ', emulator' : ''})` : '';
  return `quotes=${r(s.quotes)} fx=${r(s.fx)} search=${r(s.search)} listing=${s.krxListing ? 'on' : 'off'}${sync}`;
}

const parsed = parseSources(envSources());
assertReleasable(parsed.sources, parsed.release);
/** This build's sources. Read problems are in SOURCE_ERRORS (scripts print them; the app falls back quietly). */
export const SOURCES: DataSources = parsed.sources;
export const RELEASE: Release = parsed.release;
export const SOURCE_ERRORS: readonly string[] = parsed.errors;
/** This build's capabilities. */
export const CAN: Capabilities = capabilities(SOURCES);

/** A price typed by hand this many days ago, in a build that cannot fetch it, gets a gentle reminder on 투자. */
export const PRICE_REMINDER_DAYS = 7;
