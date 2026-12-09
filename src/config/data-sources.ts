// Where this build gets prices, reference exchange rates and instrument search from, and whether
// the KRX listing ships with it. Chosen at build time with EXPO_PUBLIC_NAITE_* environment
// variables (README "가격과 시세 출처 설정"); unset means the defaults below: the user types
// prices, reference rates come from Frankfurter while 환율 자동으로 받기 is on, search stays on
// the device. Pure TypeScript with no imports: the app, the tests and scripts/build-site.mjs read
// the same file, so the legal pages describe the same build.

/** What a remote source can be asked for. */
export type Slot = 'quotes' | 'fx' | 'search';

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
} as const satisfies Record<string, ProviderSpec>;

export type ProviderId = keyof typeof PROVIDERS;
/** The providers that can fill `S`, derived from the registry. */
export type ProviderFor<S extends Slot> = {
  [K in ProviderId]: S extends (typeof PROVIDERS)[K]['serves'][number] ? K : never;
}[ProviderId];

export type Remote<S extends Slot> = { provider: ProviderFor<S> };

export type DataSources = {
  /** `manual`: the user types every price, nothing is fetched. */
  quotes: 'manual' | Remote<'quotes'>;
  /** `manual`: no reference rates; the user types the USD/KRW rate (or a USD trade's rate is used). */
  fx: 'manual' | Remote<'fx'>;
  /** `off`: instrument search covers only what ships with the app. */
  search: 'off' | Remote<'search'>;
  /** Whether assets/data/krx-listing.json is in the build at all. */
  krxListing: boolean;
};

/**
 * No variables set, and the store build: prices typed by hand, reference rates from Frankfurter
 * (the only request, and only while 환율 자동으로 받기 is on), search on the device only, the
 * KRX listing included.
 */
export const DEFAULT_SOURCES: DataSources = { quotes: 'manual', fx: { provider: 'frankfurter' }, search: 'off', krxListing: true };

/** No request at all: every slot local. What an unreadable value falls back to, field by field. */
export const LOCAL_SOURCES: DataSources = { quotes: 'manual', fx: 'manual', search: 'off', krxListing: true };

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
});

const isProvider = (x: string): x is ProviderId => Object.prototype.hasOwnProperty.call(PROVIDERS, x);

function parseRemote<S extends Slot>(slot: S, value: string): Remote<S> | string {
  if (!isProvider(value)) return `${value} is not a known source (${Object.keys(PROVIDERS).join(', ')})`;
  const spec: ProviderSpec = PROVIDERS[value];
  return spec.serves.includes(slot) ? { provider: value as ProviderFor<S> } : `${value} does not provide ${slot}`;
}

export type ParsedSources = { sources: DataSources; release: Release; errors: string[] };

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
    },
    release: !rel || rel === 'personal' ? 'personal' : 'store',
    errors,
  };
}

/** Each unofficial source in `s`, as the variable that turned it on. Empty when a store build may ship it. */
export function storeProblems(s: DataSources): string[] {
  const slots = [
    ['QUOTES', s.quotes],
    ['FX', s.fx],
    ['SEARCH', s.search],
  ] as const;
  return slots.flatMap(([name, v]) =>
    typeof v !== 'string' && PROVIDERS[v.provider].access === 'unofficial'
      ? [`EXPO_PUBLIC_NAITE_${name}=${v.provider} is for development and personal use only`]
      : [],
  );
}

/**
 * Stops a store build that would use an unofficial source: it throws when this module loads, so
 * the app fails at start (and scripts/build-site.mjs at once) instead of shipping it.
 */
export function assertReleasable(s: DataSources, release: Release): void {
  const problems = release === 'store' ? storeProblems(s) : [];
  if (problems.length > 0)
    throw new Error(`Store build (EXPO_PUBLIC_NAITE_RELEASE=store) with an unofficial data source:\n${problems.join('\n')}`);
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
  /** Any request at all can leave the device. */
  network: boolean;
};

export function capabilities(s: DataSources): Capabilities {
  const fetchQuotes = s.quotes !== 'manual';
  const fetchFx = s.fx !== 'manual';
  const searchRemotely = s.search !== 'off';
  return { fetchQuotes, fetchFx, searchRemotely, krxListing: s.krxListing, network: fetchQuotes || fetchFx || searchRemotely };
}

/** What one remote source receives from the device. `fxCodes`: only while 환율 자동으로 받기 is on. */
export type Sent = 'symbols' | 'searchText' | 'fxCodes';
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
  return [...out.values()];
}

/** The KRX listing's facts the notices quote, when it ships. */
export type ListingFacts = { date: string; source: string; count: number };

/** Everything the notices say about data sources, so their text follows the build. */
export type SourceFacts = {
  quotes: { name: string; access: Access } | null;
  fx: { name: string; access: Access } | null;
  search: { name: string } | null;
  listing: ListingFacts | null;
  /** The hand-made US list, which ships in every build. */
  usCount: number;
  recipients: Recipient[];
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
  };
}

/** One line for logs and page metadata, e.g. "quotes=manual fx=frankfurter search=off listing=on". */
export function describeSources(s: DataSources): string {
  const r = (x: 'manual' | 'off' | Remote<Slot>) => (typeof x === 'string' ? x : x.provider);
  return `quotes=${r(s.quotes)} fx=${r(s.fx)} search=${r(s.search)} listing=${s.krxListing ? 'on' : 'off'}`;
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
