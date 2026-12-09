import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DataSources } from './data-sources';
import {
  assertReleasable,
  capabilities,
  DEFAULT_SOURCES,
  describeSources,
  LOCAL_SOURCES,
  parseSources,
  PERSONAL_YAHOO_SOURCES,
  recipients,
  sourceFacts,
  storeProblems,
} from './data-sources';

const LISTING = { date: '2026년 12월 8일', source: 'KIS master files', count: 3972 };

describe('parseSources', () => {
  it('fetches only reference rates when nothing is set: prices typed by hand, search on the device', () => {
    expect(parseSources({})).toEqual({ sources: DEFAULT_SOURCES, release: 'personal', errors: [] });
    expect(parseSources({ quotes: '', fx: ' ', search: undefined, krxListing: '' }).sources).toEqual(DEFAULT_SOURCES);
    expect(describeSources(DEFAULT_SOURCES)).toBe('quotes=manual fx=frankfurter search=off listing=on');
    expect(parseSources({ quotes: 'manual', fx: 'frankfurter', search: 'off' }).sources).toEqual(DEFAULT_SOURCES);
    expect(parseSources({ krxListing: 'off' }).sources.krxListing).toBe(false);
  });

  it('makes no request at all with the rate set to manual', () => {
    const r = parseSources({ fx: 'manual' });
    expect(r).toEqual({ sources: LOCAL_SOURCES, release: 'personal', errors: [] });
    expect(describeSources(r.sources)).toBe('quotes=manual fx=manual search=off listing=on');
    expect(capabilities(r.sources).network).toBe(false);
  });

  it('turns Yahoo on only when each variable names it, and never for rates', () => {
    const r = parseSources({ quotes: 'yahoo-unofficial', search: 'yahoo-unofficial' });
    expect(r).toEqual({ sources: PERSONAL_YAHOO_SOURCES, release: 'personal', errors: [] });
    expect(PERSONAL_YAHOO_SOURCES.fx).toEqual({ provider: 'frankfurter' });
    expect(parseSources({ quotes: 'yahoo-unofficial' }).sources).toEqual({ ...DEFAULT_SOURCES, quotes: PERSONAL_YAHOO_SOURCES.quotes });
    expect(parseSources({ fx: 'yahoo-unofficial' }).errors).toEqual(['EXPO_PUBLIC_NAITE_FX: yahoo-unofficial does not provide fx']);
  });

  it('reads the release, counting an unreadable one as a store build', () => {
    expect(parseSources({ release: 'store' }).release).toBe('store');
    expect(parseSources({ release: 'personal' }).release).toBe('personal');
    const typo = parseSources({ release: 'stor' });
    expect(typo.release).toBe('store');
    expect(typo.errors).toEqual(['EXPO_PUBLIC_NAITE_RELEASE: use store or personal, not "stor"']);
  });

  it('falls back to no request, field by field, on a value it cannot read', () => {
    const r = parseSources({ quotes: 'yahooo', fx: 'exim-proxy', search: 'frankfurter', krxListing: 'of' });
    expect(r.sources).toEqual(LOCAL_SOURCES);
    expect(r.errors).toHaveLength(4);
    expect(r.errors.join('\n')).toMatch(/exim-proxy is not a known source/);
    expect(r.errors.join('\n')).toMatch(/frankfurter does not provide search/);
  });

  it('includes the listing unless it is exactly "off", the same rule the bundler applies', () => {
    for (const v of [undefined, '', 'on', 'yes', 'OFF', ' off ']) expect(parseSources({ krxListing: v }).sources.krxListing).toBe(true);
    expect(parseSources({ krxListing: 'off' }).sources.krxListing).toBe(false);
    expect(parseSources({ krxListing: ' off ' }).errors).toHaveLength(1);
  });
});

describe('capabilities', () => {
  it('can do everything in the personal Yahoo build', () => {
    expect(capabilities(PERSONAL_YAHOO_SOURCES)).toEqual({
      fetchQuotes: true,
      fetchFx: true,
      searchRemotely: true,
      krxListing: true,
      network: true,
    });
  });

  it('fetches reference rates alone in the default build', () => {
    expect(capabilities(DEFAULT_SOURCES)).toEqual({
      fetchQuotes: false,
      fetchFx: true,
      searchRemotely: false,
      krxListing: true,
      network: true,
    });
  });

  it('makes no request at all with every slot local', () => {
    expect(capabilities(LOCAL_SOURCES)).toMatchObject({ fetchQuotes: false, fetchFx: false, searchRemotely: false, network: false });
  });
});

describe('what leaves the device', () => {
  it('is the currency codes to Frankfurter in the default build', () => {
    const frankfurter = { name: 'Frankfurter', access: 'public', host: 'api.frankfurter.dev', sends: ['fxCodes'] };
    expect(recipients(DEFAULT_SOURCES)).toEqual([frankfurter]);
    expect(sourceFacts(DEFAULT_SOURCES, LISTING, 62)).toEqual({
      quotes: null,
      fx: { name: 'Frankfurter', access: 'public' },
      search: null,
      listing: LISTING,
      usCount: 62,
      recipients: [frankfurter],
    });
  });

  it('is nothing with every slot local', () => {
    expect(recipients(LOCAL_SOURCES)).toEqual([]);
    expect(sourceFacts(LOCAL_SOURCES, LISTING, 62)).toMatchObject({ quotes: null, fx: null, search: null, recipients: [] });
  });

  it('names one recipient per source with everything it receives', () => {
    expect(recipients(PERSONAL_YAHOO_SOURCES)).toEqual([
      { name: 'Yahoo Finance', access: 'unofficial', host: 'query1.finance.yahoo.com', sends: ['symbols', 'searchText'] },
      { name: 'Frankfurter', access: 'public', host: 'api.frankfurter.dev', sends: ['fxCodes'] },
    ]);
  });

  it('leaves the listing out of the notices when it does not ship', () => {
    expect(sourceFacts({ ...DEFAULT_SOURCES, krxListing: false }, LISTING, 62).listing).toBeNull();
  });
});

describe('a store build', () => {
  it('may ship manual prices with Frankfurter rates, or no request at all', () => {
    expect(storeProblems(DEFAULT_SOURCES)).toEqual([]);
    expect(storeProblems(LOCAL_SOURCES)).toEqual([]);
    expect(() => assertReleasable(DEFAULT_SOURCES, 'store')).not.toThrow();
    expect(() => assertReleasable(LOCAL_SOURCES, 'store')).not.toThrow();
  });

  it('refuses every unofficial source, naming the variable', () => {
    expect(storeProblems(PERSONAL_YAHOO_SOURCES)).toEqual([
      'EXPO_PUBLIC_NAITE_QUOTES=yahoo-unofficial is for development and personal use only',
      'EXPO_PUBLIC_NAITE_SEARCH=yahoo-unofficial is for development and personal use only',
    ]);
    const quotesOnly: DataSources = { ...DEFAULT_SOURCES, quotes: { provider: 'yahoo-unofficial' } };
    expect(() => assertReleasable(quotesOnly, 'store')).toThrow(/EXPO_PUBLIC_NAITE_QUOTES=yahoo-unofficial/);
    expect(() => assertReleasable(PERSONAL_YAHOO_SOURCES, 'store')).toThrow(/Store build .*unofficial/);
    expect(() => assertReleasable(PERSONAL_YAHOO_SOURCES, 'personal')).not.toThrow();
  });

  describe('when the module loads', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    it('fails at start with an unofficial source', async () => {
      vi.stubEnv('EXPO_PUBLIC_NAITE_RELEASE', 'store');
      vi.stubEnv('EXPO_PUBLIC_NAITE_SEARCH', 'yahoo-unofficial');
      vi.resetModules();
      await expect(import('./data-sources')).rejects.toThrow(/EXPO_PUBLIC_NAITE_SEARCH=yahoo-unofficial/);
    });

    it('fails at start when the release is misspelled and a source is unofficial', async () => {
      vi.stubEnv('EXPO_PUBLIC_NAITE_RELEASE', 'production');
      vi.stubEnv('EXPO_PUBLIC_NAITE_QUOTES', 'yahoo-unofficial');
      vi.resetModules();
      await expect(import('./data-sources')).rejects.toThrow(/Store build/);
    });

    it('starts as a store build with manual prices and Frankfurter rates', async () => {
      vi.stubEnv('EXPO_PUBLIC_NAITE_RELEASE', 'store');
      vi.resetModules();
      const m = await import('./data-sources');
      expect(m.RELEASE).toBe('store');
      expect(m.CAN).toMatchObject({ fetchQuotes: false, fetchFx: true, searchRemotely: false });
    });

    it('starts as a store build with no request at all when rates are manual', async () => {
      vi.stubEnv('EXPO_PUBLIC_NAITE_RELEASE', 'store');
      vi.stubEnv('EXPO_PUBLIC_NAITE_FX', 'manual');
      vi.resetModules();
      const m = await import('./data-sources');
      expect(m.CAN.network).toBe(false);
    });
  });
});
