import { describe, expect, it } from 'vitest';

import { contactMailto, copyrightLine, copyrightYears, mailtoHref } from './legal';

const LABELS = { subject: '[나이테 문의]', version: '앱 버전', platform: '플랫폼' };

describe('copyright line', () => {
  it('shows the first year alone, then a range that follows the clock', () => {
    expect(copyrightYears(2026, 2026)).toBe('2026');
    expect(copyrightYears(2026, 2029)).toBe('2026–2029');
  });

  it('never goes before the first year when the device clock is wrong', () => {
    expect(copyrightYears(2026, 2019)).toBe('2026');
  });

  it('names the holder', () => {
    expect(copyrightLine('나이테', '2026')).toBe('© 2026 나이테. All rights reserved.');
  });
});

describe('contact mail', () => {
  const decode = (href: string) => {
    const url = new URL(href);
    return { to: url.pathname, subject: url.searchParams.get('subject'), body: url.searchParams.get('body') };
  };

  it('percent-encodes the subject and body and uses CRLF line breaks', () => {
    const href = mailtoHref('a@b.kr', '[나이테 문의]', 'x\ny');
    expect(href.startsWith('mailto:a@b.kr?subject=%5B')).toBe(true);
    expect(href).toContain('body=x%0D%0Ay');
    expect(href).not.toMatch(/[ \n가-힣]/);
  });

  it('carries the subject, the app version and the platform, and nothing else', () => {
    const mail = decode(contactMailto('throw111@naver.com', LABELS, { version: '1.0.0', platform: 'iOS 26.1' }));
    expect(mail.to).toBe('throw111@naver.com');
    expect(mail.subject).toBe('[나이테 문의]');
    expect(mail.body?.split('\r\n').filter(Boolean)).toEqual(['---', '앱 버전: 1.0.0', '플랫폼: iOS 26.1']);
  });

  it('cannot leak anything else a caller hands it', () => {
    const leaky = {
      version: '1.0.0',
      platform: 'Android 35',
      entries: [{ memo: '병원비 비밀', amountKRW: 987654 }],
      settings: { openingCashKRW: 123456789 },
    };
    const href = contactMailto('throw111@naver.com', LABELS, leaky);
    const text = decodeURIComponent(href);
    for (const secret of ['병원비', '987654', '123456789', 'memo', 'entries', 'openingCash']) expect(text).not.toContain(secret);
  });
});
