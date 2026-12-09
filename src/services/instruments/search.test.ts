import { describe, expect, it } from 'vitest';

import type { Instrument } from '@/domain/types';
import type { PriceProvider } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';

import { knownInstrument, popularInstruments, resolveSymbol, searchInstruments, searchLocal, symbolCandidates } from './search';

const top = (q: string, n = 3) => searchLocal(q, n).map((i) => i.symbol);

/** The user-reported queries, against the real bundled listing. */
describe('searchLocal on the bundled listing', () => {
  it.each([
    ['삼성전자', '005930.KS'],
    ['카카오', '035720.KS'],
    ['KODEX 200', '069500.KS'],
    ['TIGER 미국S&P500', '360750.KS'],
    ['ACE 미국나스닥100', '367380.KS'],
    ['005930', '005930.KS'],
    ['360750', '360750.KS'],
    ['VOO', 'VOO'],
    ['QQQ', 'QQQ'],
    ['SCHD', 'SCHD'],
    ['Apple', 'AAPL'],
    ['애플', 'AAPL'],
    ['ㅅㅅㅈㅈ', '005930.KS'],
    ['kodex200', '069500.KS'],
    ['tiger 미국 s&p500', '360750.KS'],
    ['  삼성전자 ', '005930.KS'],
    ['에코프로', '086520.KQ'],
    ['알테오젠', '196170.KQ'],
    ['현대자동차', '005380.KS'],
    ['포스코', '005490.KS'],
    ['테슬라', 'TSLA'],
  ])('%s → %s first', (q, symbol) => {
    expect(top(q, 1)).toEqual([symbol]);
  });

  it.each([
    ['삼성', '005930.KS'],
    ['카카', '035720.KS'],
    ['0059', '005930.KS'],
    ['kodex', '069500.KS'],
    ['appl', 'AAPL'],
  ])('partial %s still lists %s near the top', (q, symbol) => {
    expect(top(q, 5)).toContain(symbol);
  });

  it('knows KOSDAQ listings by their market', () => {
    expect(knownInstrument('086520.KQ')).toMatchObject({ name: '에코프로', currency: 'KRW', kind: 'stock' });
    expect(knownInstrument('086520.KS')).toBeUndefined();
  });

  it('has a popular list for the empty query', () => {
    expect(popularInstruments().map((i) => i.symbol)).toContain('360750.KS');
  });
});

describe('symbolCandidates', () => {
  it('uses the listing to pick KOSPI or KOSDAQ for a six-digit code', () => {
    expect(symbolCandidates('005930')).toEqual(['005930.KS']);
    expect(symbolCandidates('086520')).toEqual(['086520.KQ']);
  });

  it('tries KOSPI then KOSDAQ for an unknown code, and takes tickers as typed', () => {
    expect(symbolCandidates('999990')).toEqual(['999990.KS', '999990.KQ']);
    expect(symbolCandidates(' voo ')).toEqual(['VOO']);
    expect(symbolCandidates('삼성')).toEqual([]);
  });
});

describe('searchInstruments', () => {
  const remote = (list: Instrument[] | Error): PriceProvider => ({
    quote: () => Promise.reject(new PriceError('network')),
    search: () => (list instanceof Error ? Promise.reject(list) : Promise.resolve(list)),
  });
  const usd = (symbol: string): Instrument => ({ symbol, name: symbol, currency: 'USD', kind: 'stock' });

  it('keeps Korean queries on the device', async () => {
    const outcome = await searchInstruments('삼성전자', remote(new Error('should not be called')));
    expect(outcome.remote).toBe('skipped');
    expect(outcome.results[0]?.symbol).toBe('005930.KS');
  });

  it('appends remote-only matches after local ones, without duplicates', async () => {
    const outcome = await searchInstruments('VOO', remote([usd('VOO'), usd('VOOG')]));
    expect(outcome.remote).toBe('ok');
    expect(outcome.results.map((i) => i.symbol).slice(0, 2)).toEqual(['VOO', 'VOOG']);
    expect(outcome.results.filter((i) => i.symbol === 'VOO')).toHaveLength(1);
  });

  it('gives a remote KRX hit its Korean name', async () => {
    const outcome = await searchInstruments(
      'Celltrion Pharm',
      remote([{ ...usd('068760.KQ'), name: 'Celltrion Pharm Inc.', currency: 'KRW' }]),
    );
    expect(outcome.results.find((i) => i.symbol === '068760.KQ')?.name).toBe(knownInstrument('068760.KQ')?.name);
  });

  it('falls back to local results when the remote search fails', async () => {
    const outcome = await searchInstruments('VOO', remote(new PriceError('network')));
    expect(outcome).toMatchObject({ remote: 'network' });
    expect(outcome.results[0]?.symbol).toBe('VOO');
  });
});

describe('resolveSymbol', () => {
  const quoting = (live: Record<string, PriceError | 'instrument' | 'index'>): PriceProvider & { asked: string[] } => {
    const asked: string[] = [];
    return {
      asked,
      search: () => Promise.resolve([]),
      quote: (symbol) => {
        asked.push(symbol);
        const r = live[symbol] ?? new PriceError('not_found');
        if (r instanceof PriceError) return Promise.reject(r);
        const quote = { symbol, price: 100, currency: 'KRW' as const, asOf: '2026-12-08T06:30:00.000Z', source: 'live' as const };
        return Promise.resolve({
          quote,
          instrument: r === 'instrument' ? { symbol, name: 'Remote name', currency: 'KRW', kind: 'stock' } : null,
        });
      },
    };
  };

  it('tries KOSDAQ after KOSPI says not found, for an unknown code', async () => {
    const p = quoting({ '999990.KQ': 'instrument' });
    const r = await resolveSymbol('999990', p);
    expect(p.asked).toEqual(['999990.KS', '999990.KQ']);
    expect(r).toMatchObject({ ok: true, instrument: { symbol: '999990.KQ', name: 'Remote name' } });
  });

  it('names a known listing from the bundled data', async () => {
    const r = await resolveSymbol('086520', quoting({ '086520.KQ': 'instrument' }));
    expect(r).toMatchObject({ ok: true, instrument: { name: '에코프로' } });
  });

  it('stops at a network error and offers manual entry, pre-named when known', async () => {
    const p = quoting({ '005930.KS': new PriceError('network') });
    const r = await resolveSymbol('005930', p);
    expect(p.asked).toEqual(['005930.KS']);
    expect(r).toMatchObject({ ok: false, symbol: '005930.KS', reason: 'network', known: { name: '삼성전자' } });
  });

  it('refuses a price without an instrument (an index) and text that is not a code', async () => {
    expect(await resolveSymbol('^KS11', quoting({ '^KS11': 'index' }))).toMatchObject({ ok: false, reason: 'unsupported' });
    expect(await resolveSymbol('삼성 전자', quoting({}))).toBeNull();
  });
});
