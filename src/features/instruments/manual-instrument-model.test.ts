import { describe, expect, it } from 'vitest';

import { ko } from '@/strings/ko';

import type { ManualValues } from './manual-instrument-model';
import { parseManualInstrument } from './manual-instrument-model';

const base: ManualValues = { code: '247540', market: 'kosdaq', name: '에코프로비엠', kind: 'stock', price: '' };

describe('parseManualInstrument', () => {
  it('saves an unlisted KOSDAQ code under .KQ in won', () => {
    expect(parseManualInstrument(base)).toEqual({
      ok: true,
      instrument: { symbol: '247540.KQ', name: '에코프로비엠', currency: 'KRW', kind: 'stock' },
      price: null,
    });
  });

  it('saves 코스피 under .KS and 해외 as the ticker in dollars, with a typed price', () => {
    expect(parseManualInstrument({ ...base, market: 'kospi', price: '12,500' })).toMatchObject({
      ok: true,
      instrument: { symbol: '247540.KS', currency: 'KRW' },
      price: 12500,
    });
    expect(
      parseManualInstrument({ ...base, code: 'schd', market: 'overseas', name: 'Schwab US Dividend', kind: 'etf', price: '27.5' }),
    ).toMatchObject({
      ok: true,
      instrument: { symbol: 'SCHD', currency: 'USD', kind: 'etf' },
      price: 27.5,
    });
  });

  it('asks for the market instead of guessing one', () => {
    expect(parseManualInstrument({ ...base, market: null })).toEqual({ ok: false, errors: { market: ko.instrumentForm.marketError } });
  });

  it('says when the code cannot trade on the chosen market', () => {
    expect(parseManualInstrument({ ...base, market: 'overseas' })).toEqual({
      ok: false,
      errors: { market: ko.instrumentForm.marketMismatch },
    });
    expect(parseManualInstrument({ ...base, code: 'VOO', market: 'kosdaq' })).toEqual({
      ok: false,
      errors: { market: ko.instrumentForm.marketMismatch },
    });
  });

  it('reports every problem at once, and the code before the market', () => {
    expect(parseManualInstrument({ code: '삼성', market: null, name: ' ', kind: 'stock', price: 'abc' })).toEqual({
      ok: false,
      errors: { code: ko.instrumentForm.directFormatError, name: ko.instrumentForm.nameError, price: ko.entryForm.priceError },
    });
  });
});
