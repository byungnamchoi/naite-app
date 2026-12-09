import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DataSources } from './data-sources';
import {
  assertReleasable,
  capabilities,
  DEFAULT_SOURCES,
  describeSources,
  parseSources,
  PERSONAL_YAHOO_SOURCES,
  recipients,
  sourceFacts,
  storeProblems,
} from './data-sources';

const LISTING = { date: '2026년 12월 8일', source: 'KIS master files', count: 3972 };

describe('parseSources', () => {
  it('is manual when nothing is set: prices typed by hand, nothing leaves the device', () => {
    expect(parseSources({})).toEqual({ sources: DEFAULT_SOURCES, release: 'personal', errors: [] });
    expect(parseSources({ quotes: '', fx: ' ', search: undefined, krxListing: '' }).sources).toEqual(DEFAULT_SOURCES);
    expect(describeSources(DEFAULT_SOURCES)).toBe('quotes=manual fx=manual search=off listing=on');
    expect(parseSources({ quotes: 'manual', fx: 'manual', search: 'off' }).sources).toEqual(DEFAULT_SOURCES);
    expect(parseSources({ krxListing: 'off' }).sources.krxListing).toBe(false);
  });

  it('turns Yahoo on only when each variable names it', () => {
    const r = parseSources({ quotes: 'yahoo-unofficial', fx: 'yahoo-unofficial', search: 'yahoo-unofficial' });
    expect(r).toEqual({ sources: PERSONAL_YAHOO_SOURCES, release: 'personal', errors: [] });
    expect(parseSources({ quotes: 'yahoo-unofficial' }).sources).toEqual({ ...DEFAULT_SOURCES, quotes: PERSONAL_YAHOO_SOURCES.quotes });
  });

  it('reads the release, counting an unreadable one as a store build', () => {
    expect(parseSources({ release: 'store' }).release).toBe('store');
    expect(parseSources({ release: 'personal' }).release).toBe('personal');
    const typo = parseSources({ release: 'stor' });
    expect(typo.release).toBe('store');
    expect(typo.errors).toEqual(['EXPO_PUBLIC_NAITE_RELEASE: use store or personal, not "stor"']);
  });

  it('takes the proxied official rate with an https base URL, trailing slash dropped', () => {
    const r = parseSources({ fx: 'exim-proxy', fxUrl: 'https://fx.example.com/api/' });
    expect(r.errors).toEqual([]);
    expect(r.sources.fx).toEqual({ provider: 'exim-proxy', baseUrl: 'https://fx.example.com/api' });
  });

  it.each([
    ['no URL', undefined],
    ['plain http', 'http://fx.example.com'],
    ['credentials', 'https://user:pw@fx.example.com'],
    ['a query', 'https://fx.example.com/?key=secret'],
    ['not a URL', 'fx.example.com'],
  ])('refuses the proxy with %s and fetches no rate', (_, fxUrl) => {
    const r = parseSources({ fx: 'exim-proxy', fxUrl });
    expect(r.sources.fx).toBe('manual');
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain('EXPO_PUBLIC_NAITE_FX');
  });

  it('falls back to no request, field by field, on a value it cannot read', () => {
    const r = parseSources({ quotes: 'yahooo', fx: 'exim-proxy', search: 'exim-proxy', krxListing: 'of' });
    expect(r.sources).toEqual({ quotes: 'manual', fx: 'manual', search: 'off', krxListing: true });
    expect(r.errors).toHaveLength(4);
    expect(r.errors.join('\n')).toMatch(/not a known source/);
    expect(r.errors.join('\n')).toMatch(/does not provide search/);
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
      refresh: true,
      searchRemotely: true,
      krxListing: true,
      network: true,
    });
  });

  it('makes no request at all in the default build', () => {
    const c = capabilities(DEFAULT_SOURCES);
    expect(c).toMatchObject({ fetchQuotes: false, fetchFx: false, refresh: false, searchRemotely: false, network: false });
  });

  it('refreshes the rate alone when only the rate is fetched', () => {
    const s: DataSources = { ...DEFAULT_SOURCES, fx: { provider: 'exim-proxy', baseUrl: 'https://fx.example.com' } };
    expect(capabilities(s)).toMatchObject({ fetchQuotes: false, fetchFx: true, refresh: true, network: true });
  });
});

describe('what leaves the device', () => {
  it('is nothing in the default build', () => {
    expect(recipients(DEFAULT_SOURCES)).toEqual([]);
    expect(sourceFacts(DEFAULT_SOURCES, LISTING, 62)).toEqual({
      quotes: null,
      fx: null,
      search: null,
      listing: LISTING,
      usCount: 62,
      recipients: [],
    });
  });

  it('names one recipient per source with everything it receives', () => {
    expect(recipients(PERSONAL_YAHOO_SOURCES)).toEqual([
      { name: 'Yahoo Finance', access: 'unofficial', host: 'query1.finance.yahoo.com', sends: ['symbols', 'fxCode', 'searchText'] },
    ]);
    const mixed: DataSources = { ...DEFAULT_SOURCES, fx: { provider: 'exim-proxy', baseUrl: 'https://fx.example.com:8443/v1' } };
    expect(recipients(mixed)).toEqual([{ name: '한국수출입은행', access: 'proxy', host: 'fx.example.com:8443', sends: ['fxRequest'] }]);
  });

  it('leaves the listing out of the notices when it does not ship', () => {
    expect(sourceFacts({ ...DEFAULT_SOURCES, krxListing: false }, LISTING, 62).listing).toBeNull();
  });
});

describe('a store build', () => {
  const proxy: DataSources = { ...DEFAULT_SOURCES, fx: { provider: 'exim-proxy', baseUrl: 'https://fx.example.com' } };

  it('may ship manual prices or the proxied official rate', () => {
    expect(storeProblems(DEFAULT_SOURCES)).toEqual([]);
    expect(storeProblems(proxy)).toEqual([]);
    expect(() => assertReleasable(DEFAULT_SOURCES, 'store')).not.toThrow();
    expect(() => assertReleasable(proxy, 'store')).not.toThrow();
  });

  it('refuses every unofficial source, naming the variable', () => {
    expect(storeProblems(PERSONAL_YAHOO_SOURCES)).toEqual([
      'EXPO_PUBLIC_NAITE_QUOTES=yahoo-unofficial is for development and personal use only',
      'EXPO_PUBLIC_NAITE_FX=yahoo-unofficial is for development and personal use only',
      'EXPO_PUBLIC_NAITE_SEARCH=yahoo-unofficial is for development and personal use only',
    ]);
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

    it('starts as a manual store build', async () => {
      vi.stubEnv('EXPO_PUBLIC_NAITE_RELEASE', 'store');
      vi.resetModules();
      const m = await import('./data-sources');
      expect(m.RELEASE).toBe('store');
      expect(m.CAN.network).toBe(false);
    });
  });
});
