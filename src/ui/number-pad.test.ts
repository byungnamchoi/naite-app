import { describe, expect, it } from 'vitest';

import { numberPadHasReturnKey } from './number-pad';

describe('numberPadHasReturnKey', () => {
  it('is there on iOS 26 and later', () => {
    expect(numberPadHasReturnKey('ios', '26.0')).toBe(true);
    expect(numberPadHasReturnKey('ios', '27.2')).toBe(true);
  });

  it('is missing on older iOS, where the form shows its own 다음', () => {
    expect(numberPadHasReturnKey('ios', '18.6')).toBe(false);
    expect(numberPadHasReturnKey('ios', '16.4')).toBe(false);
    expect(numberPadHasReturnKey('ios', '')).toBe(false);
  });

  it('is there on Android and left to the form on web', () => {
    expect(numberPadHasReturnKey('android', 24)).toBe(true);
    expect(numberPadHasReturnKey('web', '')).toBe(false);
  });
});
