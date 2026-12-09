import { describe, expect, it } from 'vitest';

import { siteHref, siteUrlFrom } from './legal';

describe('siteUrlFrom', () => {
  it('takes an https address and drops trailing slashes', () => {
    expect(siteUrlFrom('https://example.github.io/naite/')).toBe('https://example.github.io/naite');
    expect(siteUrlFrom(' https://naite.example.com ')).toBe('https://naite.example.com');
  });

  it('is null when unset, not https, or carrying a query, fragment or credentials', () => {
    expect(siteUrlFrom(undefined)).toBeNull();
    expect(siteUrlFrom('')).toBeNull();
    expect(siteUrlFrom('http://example.com')).toBeNull();
    expect(siteUrlFrom('https://example.com/?a=1')).toBeNull();
    expect(siteUrlFrom('https://example.com/#x')).toBeNull();
    expect(siteUrlFrom('https://user:pw@example.com')).toBeNull();
    expect(siteUrlFrom('javascript:alert(1)')).toBeNull();
  });

  it('links each published page under it', () => {
    expect(siteHref('https://example.github.io/naite', 'privacy')).toBe('https://example.github.io/naite/privacy.html');
  });
});
