import { describe, expect, it } from 'vitest';

import type { Instrument } from '@/domain/types';

import { buildIndex, initials, matchIndex, searchKey } from './match';

const kr = (code: string, name: string, rank: number, ...aliases: string[]) => ({
  instrument: { symbol: `${code}.KS`, name, currency: 'KRW', kind: 'stock' } satisfies Instrument,
  code,
  names: [name, ...aliases],
  rank,
});
const us = (symbol: string, name: string, rank: number, ...aliases: string[]) => ({
  instrument: { symbol, name, currency: 'USD', kind: 'etf' } satisfies Instrument,
  names: [name, ...aliases],
  rank,
});

const index = buildIndex([
  kr('005930', '삼성전자', 0, 'Samsung Electronics'),
  kr('005935', '삼성전자우', 2),
  kr('028260', '삼성물산', 5),
  kr('035720', '카카오', 20),
  kr('323410', '카카오뱅크', 15),
  kr('360750', 'TIGER 미국S&P500', 30),
  kr('069500', 'KODEX 200', 10),
  us('VOO', 'Vanguard S&P 500 ETF', 0, '뱅가드', 'S&P500'),
]);
const find = (q: string) => matchIndex(index, q).map((i) => i.symbol);

describe('searchKey and initials', () => {
  it('ignores case, spaces and punctuation', () => {
    expect(searchKey(' TIGER 미국S&P 500 ')).toBe('tiger미국sp500');
    expect(searchKey('kodex200')).toBe(searchKey('KODEX 200'));
  });

  it('composes decomposed Hangul (NFD input) and keeps bare consonants', () => {
    expect(searchKey('삼성전자'.normalize('NFD'))).toBe('삼성전자');
    expect(searchKey('ㅅㅅㅈㅈ')).toBe('ㅅㅅㅈㅈ');
  });

  it('maps each syllable to its initial consonant', () => {
    expect(initials('삼성전자')).toBe('ㅅㅅㅈㅈ');
    expect(initials('tiger미국sp500')).toBe('tigerㅁㄱsp500');
  });
});

describe('matchIndex', () => {
  it('finds Korean names by substring and prefix, exact first', () => {
    expect(find('카카오')).toEqual(['035720.KS', '323410.KS']);
    expect(find('뱅크')).toEqual(['323410.KS']);
  });

  it('ranks prefix matches by rank, then the shorter name', () => {
    expect(find('삼성')).toEqual(['005930.KS', '005935.KS', '028260.KS']);
  });

  it('matches 초성, also mid-typing', () => {
    expect(find('ㅅㅅㅈㅈ')).toEqual(['005930.KS', '005935.KS']);
    expect(find('ㅋㅋㅇ')).toEqual(['035720.KS', '323410.KS']);
    expect(find('삼성ㅁ')).toEqual(['028260.KS']);
  });

  it('matches code prefixes and exact codes', () => {
    expect(find('0059')).toEqual(['005930.KS', '005935.KS']);
    expect(find('069500')).toEqual(['069500.KS']);
  });

  it('is case- and space-insensitive for Latin names and tickers', () => {
    expect(find('kodex200')).toEqual(['069500.KS']);
    expect(find('tiger 미국 s&p500')).toEqual(['360750.KS']);
    expect(find('voo')).toEqual(['VOO']);
    expect(find('samsung')).toEqual(['005930.KS']);
  });

  it('puts an exact ticker or alias ahead of name substrings', () => {
    expect(find('S&P500')[0]).toBe('VOO');
    expect(find('뱅가드')).toEqual(['VOO']);
  });

  it('returns nothing for blank input or no match', () => {
    expect(find('   ')).toEqual([]);
    expect(find('없는종목')).toEqual([]);
  });
});
