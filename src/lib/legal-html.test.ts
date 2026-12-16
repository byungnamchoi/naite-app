import { describe, expect, it } from 'vitest';

import type { LegalDoc } from '@/strings/ko';

import type { SiteChrome } from './legal-html';
import { escapeHtml, renderDocPage, renderIndexPage } from './legal-html';

const palette = { background: '#fff', foreground: '#000', 'muted-foreground': '#555', border: '#ddd' };
const chrome: SiteChrome = {
  app: '나이테',
  skip: '본문으로 건너뛰기',
  navLabel: '약관과 안내',
  nav: [
    { file: 'a.html', label: 'A <문서>' },
    { file: 'b.html', label: 'B' },
  ],
  footer: ['© 2026 "나이테"'],
  meta: { 'naite-sources': '{"quotes":"manual"}' },
  palettes: { light: palette, dark: { ...palette, background: '#000', foreground: '#fff' } },
};
const HOSTILE = `<script>alert("x")</script> & 'q'`;
const doc: LegalDoc = {
  title: `제목 ${HOSTILE}`,
  summary: `요약 ${HOSTILE}`,
  sections: [
    { heading: `첫째 ${HOSTILE}`, body: [`문단 ${HOSTILE}`, [`항목 ${HOSTILE}`, '둘째 항목']] },
    { heading: '둘째', body: ['끝'] },
  ],
};

describe('escapeHtml', () => {
  it('escapes the five characters that matter in text and attributes', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});

describe('renderDocPage', () => {
  const html = renderDocPage(chrome, 'a.html', '제목 · 나이테', doc, '시행일 2026년 12월 9일');

  it('escapes every piece of text, so no markup comes from the copy', () => {
    expect(html).not.toContain('<script');
    expect(html).toContain(escapeHtml(HOSTILE));
    expect(html).toContain('A &lt;문서&gt;');
    expect(html).toContain('© 2026 &quot;나이테&quot;');
    expect(html).toContain('content="{&quot;quotes&quot;:&quot;manual&quot;}"');
  });

  it('is one Korean document: h1 title, an h2 per section, paragraphs and lists in order', () => {
    expect(html.startsWith('<!doctype html>\n<html lang="ko">')).toBe(true);
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html.match(/<h2>/g)).toHaveLength(2);
    expect(html.match(/<main id="main"/g)).toHaveLength(1);
    const order = ['<h1>', '시행일', '요약', '<h2>첫째', '<p>문단', '<li>항목', '<li>둘째 항목', '<h2>둘째', '<p>끝'].map((s) =>
      html.indexOf(s),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('marks the current page in the navigation and links home', () => {
    expect(html).toContain('<a href="a.html" aria-current="page">');
    expect(html).toContain('<a href="b.html">');
    expect(html).toContain('<a href="index.html">나이테</a>');
  });

  it('needs nothing from outside: no script, no remote stylesheet, image or font', () => {
    expect(html).not.toMatch(/<script|<img|<iframe|@import|url\(/i);
    expect(html.match(/<link[^>]*>/g)).toEqual([
      '<link rel="icon" type="image/png" href="favicon.png">',
      '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
    ]);
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//i);
  });

  it('follows the reader’s light or dark setting and prints without the navigation', () => {
    expect(html).toContain('<meta name="color-scheme" content="light dark">');
    expect(html).toContain('@media (prefers-color-scheme:dark){:root{--bg:#000;--fg:#fff;');
    expect(html).toMatch(/@media print\{[^\n]*nav,\.skip\{display:none\}/);
  });
});

describe('renderIndexPage', () => {
  const html = renderIndexPage(chrome, 'index.html', {
    title: '나이테 약관과 안내',
    pageTitle: '나이테 약관과 안내',
    intro: `소개 ${HOSTILE}`,
    docsHeading: '문서',
    docs: [{ file: 'a.html', title: 'A', summary: `A 요약 ${HOSTILE}` }],
    contact: { heading: '문의', body: '메일로 보내 주세요.', label: '메일 주소', email: 'me@example.com' },
  });

  it('lists the documents with their summaries and gives the contact as a mail link', () => {
    expect(html).not.toContain('<script');
    expect(html).toContain(`<a href="a.html">A</a>\n<p class="muted">A 요약 ${escapeHtml(HOSTILE)}</p>`);
    expect(html).toContain('메일 주소: <a href="mailto:me@example.com">me@example.com</a>');
  });
});
