import { describe, expect, it } from 'vitest';

import { FX_REFRESH_MS, FX_RETRY_MS, fxRefreshDue, newerFx, rateStale, usdKrw } from './fx';
import type { Entry, FxSnapshot, ISODate, LedgerData, Quote } from './types';
import { DEFAULT_SETTINGS, USDKRW_SYMBOL } from './types';

const day = (s: string) => s as ISODate;
const snapshot = (fetchedAt: string, usd = 1317.59): FxSnapshot => ({
  date: day(fetchedAt.slice(0, 10)),
  fetchedAt,
  krw: { USD: usd, JPY: 820.14, EUR: 1429.84 },
});
const typed = (asOf: string, price = 1320): Quote => ({ symbol: USDKRW_SYMBOL, price, currency: 'KRW', asOf, source: 'manual' });
const usdTrade = (date: string, fxRate: number): Entry => ({
  id: `t-${date}`,
  date: day(date),
  kind: 'trade',
  symbol: 'VOO',
  side: 'buy',
  quantity: 1,
  price: 600,
  currency: 'USD',
  fxRate,
  tagIds: [],
});

type Data = Pick<LedgerData, 'quotes' | 'entries' | 'fx' | 'settings'>;
const data = (p: { quote?: Quote; fx?: FxSnapshot; entries?: Entry[]; autoFx?: boolean; since?: string | null }): Data => ({
  quotes: p.quote ? { [USDKRW_SYMBOL]: p.quote } : {},
  entries: p.entries ?? [usdTrade('2026-11-02', 1390)],
  fx: p.fx ?? null,
  settings: { ...DEFAULT_SETTINGS, autoFx: p.autoFx ?? true, autoFxSince: p.since === undefined ? null : p.since },
});
const rateOf = (d: Data, canFetch = true) => {
  const r = usdKrw(d, canFetch);
  return r && `${r.source} ${r.rate}`;
};

const FETCH = '2026-12-09T03:00:00.000Z';

describe('usdKrw: the rate that values dollar holdings', () => {
  describe('with automatic rates on', () => {
    it('uses the reference rate', () => {
      expect(rateOf(data({ fx: snapshot(FETCH) }))).toBe('reference 1317.59');
    });

    it('uses a rate typed after choosing automatic rates, even after newer fetches, until they are chosen again', () => {
      const since = '2026-12-01T00:00:00.000Z';
      const d = data({ quote: typed('2026-12-05T00:00:00.000Z'), fx: snapshot(FETCH), since });
      expect(rateOf(d)).toBe('manual 1320');
      // 참고 환율 쓰기: chosen again after the typing.
      expect(rateOf({ ...d, settings: { ...d.settings, autoFxSince: '2026-12-09T04:00:00.000Z' } })).toBe('reference 1317.59');
    });

    it('counts any typed rate as chosen when automatic rates were on from the start', () => {
      expect(rateOf(data({ quote: typed('2026-12-01T00:00:00.000Z'), fx: snapshot(FETCH), since: null }))).toBe('manual 1320');
    });

    it('lets the reference rate replace a rate typed before automatic rates were chosen (an upgrade)', () => {
      const d = data({ quote: typed('2026-11-20T00:00:00.000Z'), fx: snapshot(FETCH), since: '2026-12-09T00:00:00.000Z' });
      expect(rateOf(d)).toBe('reference 1317.59');
    });

    it('falls back to the last known rate before any reference rate arrives', () => {
      expect(rateOf(data({ quote: typed('2026-11-20T00:00:00.000Z'), since: '2026-12-09T00:00:00.000Z' }))).toBe('manual 1320');
      expect(rateOf(data({ since: '2026-12-09T00:00:00.000Z' }))).toBe('trade 1390');
    });
  });

  describe('with automatic rates off, or a build that cannot fetch them', () => {
    it('uses the newer of the stored rate and the last reference rate', () => {
      const older = data({ autoFx: false, quote: typed('2026-12-01T00:00:00.000Z'), fx: snapshot(FETCH) });
      expect(rateOf(older)).toBe('reference 1317.59');
      const newer = data({ autoFx: false, quote: typed('2026-12-09T05:00:00.000Z'), fx: snapshot(FETCH) });
      expect(rateOf(newer)).toBe('manual 1320');
      expect(rateOf(data({ quote: typed('2026-12-01T00:00:00.000Z'), fx: snapshot(FETCH) }), false)).toBe('reference 1317.59');
    });

    it('uses the last dollar trade with neither, and nothing without one', () => {
      expect(rateOf(data({ autoFx: false, entries: [usdTrade('2026-10-01', 1380), usdTrade('2026-11-02', 1390)] }))).toBe('trade 1390');
      expect(usdKrw(data({ autoFx: false, entries: [] }), true)).toBeNull();
    });
  });
});

describe('fxRefreshDue: at most one automatic request every few hours', () => {
  const now = Date.parse('2026-12-09T12:00:00.000Z');

  it('asks when there are no rates yet', () => {
    expect(fxRefreshDue(null, null, now)).toBe(true);
  });

  it('does not ask again until FX_REFRESH_MS after the last good rates', () => {
    expect(fxRefreshDue(snapshot(new Date(now - FX_REFRESH_MS + 1000).toISOString()), null, now)).toBe(false);
    expect(fxRefreshDue(snapshot(new Date(now - FX_REFRESH_MS).toISOString()), null, now)).toBe(true);
  });

  it('waits FX_RETRY_MS after any try, so a failing network is not asked on every return', () => {
    expect(fxRefreshDue(null, now - FX_RETRY_MS + 1000, now)).toBe(false);
    expect(fxRefreshDue(null, now - FX_RETRY_MS, now)).toBe(true);
  });

  it('asks when the last rates claim a time ahead of the clock', () => {
    expect(fxRefreshDue(snapshot('2027-01-01T00:00:00.000Z'), null, now)).toBe(true);
  });
});

describe('rateStale: the 가격 확인 rule for the rate', () => {
  const now = new Date('2026-12-09T03:00:00.000Z');
  const reference = (fetchedAt: string) => usdKrw(data({ fx: snapshot(fetchedAt) }), true);

  it('is not stale while reference rates keep arriving, whatever day they refer to', () => {
    const r = usdKrw(data({ fx: { ...snapshot(FETCH), date: day('2026-12-04') } }), true);
    expect(rateStale(r, now, 7)).toBe(false);
  });

  it('is stale when reference rates stopped arriving, or a typed rate is over the limit', () => {
    expect(rateStale(reference('2026-12-01T00:00:00.000Z'), now, 7)).toBe(true);
    const old = usdKrw(data({ autoFx: false, quote: typed('2026-11-30T00:00:00.000Z') }), true);
    expect(rateStale(old, now, 7)).toBe(true);
  });

  it('never checks a trade’s rate or no rate', () => {
    expect(rateStale(usdKrw(data({ autoFx: false, entries: [usdTrade('2026-01-01', 1300)] }), true), now, 7)).toBe(false);
    expect(rateStale(null, now, 7)).toBe(false);
  });
});

describe('newerFx', () => {
  it('keeps the snapshot that arrived later, whichever side it is on', () => {
    const a = snapshot('2026-12-08T03:00:00.000Z');
    const b = snapshot('2026-12-09T03:00:00.000Z');
    expect(newerFx(a, b)).toBe(b);
    expect(newerFx(b, a)).toBe(b);
    expect(newerFx(null, a)).toBe(a);
    expect(newerFx(a, null)).toBe(a);
    expect(newerFx(null, null)).toBeNull();
  });
});
