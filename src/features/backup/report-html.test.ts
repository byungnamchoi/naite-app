import { describe, expect, it } from 'vitest';

import { toBase64, utf8Encode } from '@/domain/bytes';
import { monthlyCashflow } from '@/domain/cashflow';
import { NAMES } from '@/domain/fixtures/names';
import { sampleData } from '@/domain/sample';
import { sha256 } from '@/domain/pbkdf2';
import type { CategoryId, Entry, ISODate } from '@/domain/types';
import { formatWon } from '@/lib/format';

import { reportHtml, reportModel, reportRange } from './report-html';

const NOW = new Date('2026-12-09T06:30:00Z');
const COPY = '© 2026 나이테. All rights reserved.';

function data() {
  const s = sampleData('2026-12-09' as ISODate, NAMES);
  const evil = {
    id: 'evil' as CategoryId,
    kind: 'expense' as const,
    name: '<b>간식</b> & "음료"',
    order: 9,
    builtin: false,
    hidden: false,
  };
  const memo: Entry = {
    id: 'x',
    kind: 'expense',
    date: '2026-12-08' as ISODate,
    amountKRW: 3000,
    categoryId: evil.id,
    tagIds: [],
    memo: `<script>alert('x')</script><img src="http://evil.example/a.png">`,
  };
  return {
    ...s,
    categories: [...s.categories, evil],
    entries: [...s.entries, memo],
    instruments: { ...s.instruments, VOO: { ...s.instruments.VOO, name: 'Vanguard <S&P> 500' } },
  };
}

describe('report HTML', () => {
  it('escapes every piece of user text', () => {
    const html = reportHtml({ data: data(), span: { kind: 'month', year: 2026, month: 12 }, now: NOW, copyright: COPY });
    // The only script is the page layout one at the end; the memo's stays text.
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html.indexOf('<script>')).toBeGreaterThan(html.indexOf('<footer id="page-footer"'));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>간식');
    expect(html).toContain('&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;간식&lt;/b&gt; &amp; &quot;음료&quot;');
    expect(html).toContain('Vanguard &lt;S&amp;P&gt; 500');
  });

  it('is one self-contained, semantic Korean document', () => {
    const html = reportHtml({ data: data(), span: { kind: 'year', year: 2026 }, now: NOW, copyright: COPY });
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="ko">');
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).toContain('<th scope="col"');
    expect(html).toContain('<th scope="row">');
    expect(html).toContain('<caption>');
    // Nothing fetched from anywhere: no tag carries src or href, no url() or @import.
    // (Escaped user text has no real tags, so only the markup is checked.)
    const markup = html.match(/<[^>]*>/g)!.join('');
    expect(markup).not.toMatch(/\ssrc=|\shref=|<link|<img|<iframe/i);
    expect(html).not.toMatch(/url\(|@import/i);
    // The policy forbids every fetch and admits exactly the inline layout script, by its hash.
    const script = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
    const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)![1];
    expect(policy).toBe(`default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${toBase64(sha256(utf8Encode(script)))}'`);
  });

  it('puts the brand, copyright, investing notice and quote time in the page footer', () => {
    const d = data();
    const footerOf = (x: typeof d) => {
      const html = reportHtml({ data: x, span: { kind: 'month', year: 2026, month: 12 }, now: NOW, copyright: COPY });
      return html.slice(html.indexOf('<footer id="page-footer" class="page">'));
    };
    const footer = footerOf(d);
    expect(footer).toContain('나이테 · © 2026 나이테. All rights reserved. · 나이테는 기록과 계산을 돕는 도구이며');
    // The sample's prices were typed in, and the footer says so.
    expect(footer).toMatch(/직접 입력 · \d+\/\d+ \d{2}:\d{2} 기준/);
    const live = { ...d.quotes.VOO, source: 'live' as const, asOf: '2026-12-09T07:00:00.000Z' };
    expect(footerOf({ ...d, quotes: { ...d.quotes, VOO: live } })).toMatch(/최근 시세 · \d+\/\d+ \d{2}:\d{2} 기준/);
    expect(footerOf({ ...d, quotes: {} })).toContain('받아 온 시세 없음');
  });

  it('totals match the domain cash flow for the same months', () => {
    const d = data();
    for (const span of [{ kind: 'year', year: 2026 } as const, { kind: 'month', year: 2026, month: 3 } as const]) {
      const m = reportModel(d, span);
      const r = reportRange(span);
      const flows = [...monthlyCashflow(d.entries).values()].filter((f) => f.month >= r.from.slice(0, 7) && f.month <= r.to.slice(0, 7));
      const sum = (k: 'incomeTotal' | 'expense' | 'invested' | 'leftover') => flows.reduce((a, f) => a + f[k], 0);
      expect(m.totals).toEqual({
        income: sum('incomeTotal'),
        expense: sum('expense'),
        invested: sum('invested'),
        leftover: sum('leftover'),
      });
      expect(m.incomeBy.reduce((a, [, v]) => a + v, 0)).toBe(m.totals.income);
      expect(m.expenseBy.reduce((a, [, v]) => a + v, 0)).toBe(m.totals.expense);
      const html = reportHtml({ data: d, span, now: NOW, copyright: COPY });
      for (const v of Object.values(m.totals)) expect(html).toContain(`<td class="num">${formatWon(v)}</td>`);
      expect(m.entries.every((e) => e.date >= r.from && e.date <= r.to)).toBe(true);
    }
  });

  it('says gain or loss in words, with the sign', () => {
    const html = reportHtml({ data: data(), span: { kind: 'month', year: 2026, month: 12 }, now: NOW, copyright: COPY });
    expect(html).toMatch(/<td class="num">수익 \+[\d,]+원 \(\+\d+\.\d{2}%\)<\/td>/);
  });

  it('an empty period says so instead of empty tables', () => {
    const html = reportHtml({ data: data(), span: { kind: 'year', year: 2001 }, now: NOW, copyright: COPY });
    expect(html).toContain('이 기간에는 기록이 없어요.');
    expect(html).toContain(`<td class="num">${formatWon(0)}</td>`);
  });
});
