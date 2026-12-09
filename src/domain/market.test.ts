import { describe, expect, it } from 'vitest';

import { buildSymbol, defaultMarket, marketCurrency, normalizeCode } from './market';

describe('buildSymbol', () => {
  it('puts a KRX code on the market the user chose', () => {
    expect(buildSymbol('005930', 'kospi')).toBe('005930.KS');
    expect(buildSymbol('247540', 'kosdaq')).toBe('247540.KQ');
  });

  it('reads codes the way people type them', () => {
    expect(buildSymbol(' 247 540 ', 'kosdaq')).toBe('247540.KQ');
    expect(buildSymbol('0091c0', 'kospi')).toBe('0091C0.KS');
    // A suffix typed by hand gives way to the chosen market.
    expect(buildSymbol('247540.ks', 'kosdaq')).toBe('247540.KQ');
  });

  it('keeps a ticker as typed for 해외', () => {
    expect(buildSymbol('voo', 'overseas')).toBe('VOO');
    expect(buildSymbol('BRK-B', 'overseas')).toBe('BRK-B');
  });

  it('refuses a code that cannot trade on the chosen market', () => {
    expect(buildSymbol('VOO', 'kospi')).toBeNull();
    expect(buildSymbol('12345', 'kosdaq')).toBeNull();
    expect(buildSymbol('005930', 'overseas')).toBeNull();
    expect(buildSymbol('', 'overseas')).toBeNull();
    expect(buildSymbol('삼성전자', 'kospi')).toBeNull();
  });
});

describe('defaultMarket', () => {
  const listing = new Set(['005930.KS', '247540.KQ']);
  const listed = (s: string) => listing.has(s);

  it('takes a listed code’s market from the listing', () => {
    expect(defaultMarket('005930', listed)).toBe('kospi');
    expect(defaultMarket('247540', listed)).toBe('kosdaq');
    expect(defaultMarket('247540.KS', listed)).toBe('kosdaq');
  });

  it('leaves an unlisted KRX code for the user to place', () => {
    expect(defaultMarket('123456', listed)).toBeNull();
  });

  it('starts a ticker on 해외 and text that is no code on nothing', () => {
    expect(defaultMarket('VOO', listed)).toBe('overseas');
    expect(defaultMarket('', listed)).toBeNull();
    expect(defaultMarket('삼성', listed)).toBeNull();
  });
});

describe('marketCurrency and normalizeCode', () => {
  it('prices KRX markets in won and 해외 in dollars', () => {
    expect(marketCurrency('kospi')).toBe('KRW');
    expect(marketCurrency('kosdaq')).toBe('KRW');
    expect(marketCurrency('overseas')).toBe('USD');
  });

  it('drops spaces and a KRX suffix only', () => {
    expect(normalizeCode(' 005930.KQ ')).toBe('005930');
    expect(normalizeCode('brk.b')).toBe('BRK.B');
  });
});
