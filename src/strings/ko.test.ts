import { describe, expect, it } from 'vitest';

import type { LegalDocKey } from '@/config/legal';
import { LEGAL, LEGAL_DOCS } from '@/config/legal';

import type { LegalDoc, LegalVars } from './ko';
import { ko } from './ko';

const VARS: LegalVars = {
  holder: LEGAL.holder,
  email: LEGAL.contactEmail,
  listingDate: '2026년 12월 8일',
  listingSource: 'KIS master files',
  listingCount: 3972,
  usCount: 62,
};

const read = (key: LegalDocKey): LegalDoc => (ko.legal.docs[key] as (v: LegalVars) => LegalDoc)(VARS);
const flatten = (doc: LegalDoc) => [doc.title, doc.summary, ...doc.sections.flatMap((s) => [s.heading, ...s.body.flat()])].join('\n');

/**
 * Every string ko can show: plain strings, and what each function returns when called with a
 * number, a string, or the notice variables (whichever it takes; a wrong guess only yields
 * "undefined" or "[object Object]" in the text, which does not hide a word).
 */
function allText(node: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 8) return out;
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => allText(n, out, depth + 1));
  else if (typeof node === 'function') {
    for (const args of [[3, 2], ['2026년 12월 9일', '2026년 12월 9일'], [VARS]]) {
      try {
        allText((node as (...a: unknown[]) => unknown)(...args), out, depth + 1);
      } catch {
        // A guess that does not fit this function; another one will.
      }
    }
  } else if (node && typeof node === 'object') Object.values(node).forEach((n) => allText(n, out, depth + 1));
  return out;
}

describe('user-facing wording', () => {
  // Quotes can be minutes old or stale; the app says "최근 시세" and the time instead.
  it('never calls a quote real-time', () => {
    const text = allText(ko);
    expect(text.length).toBeGreaterThan(500);
    expect(text.some((t) => t.includes('최근 시세'))).toBe(true);
    // Function results are walked too (this one only exists inside 시세·데이터 안내).
    expect(text.some((t) => t.includes('3,972'))).toBe(true);
    expect(text.filter((t) => t.includes('실시간'))).toEqual([]);
  });
});

describe('legal notices', () => {
  it.each(LEGAL_DOCS)('%s has a title, a summary and non-empty sections', (key) => {
    const doc = read(key);
    expect(doc.title).toBe(ko.legal.titles[key]);
    expect(doc.summary.length).toBeGreaterThan(0);
    expect(doc.sections.length).toBeGreaterThan(0);
    for (const s of doc.sections) {
      expect(s.heading.length).toBeGreaterThan(0);
      expect(s.body.length).toBeGreaterThan(0);
    }
    expect(new Set(doc.sections.map((s) => s.heading)).size).toBe(doc.sections.length);
  });

  it('makes no claim about legal force (the copy is an unreviewed draft)', () => {
    for (const key of LEGAL_DOCS) expect(flatten(read(key))).not.toMatch(/법적\s*효력/);
  });

  it('gives the contact address where the privacy policy and terms ask for it', () => {
    expect(flatten(read('privacy'))).toContain(LEGAL.contactEmail);
    expect(flatten(read('terms'))).toContain(LEGAL.contactEmail);
  });

  it('says the same no-guarantee sentence on 미래 and in 투자 유의사항', () => {
    const investing = flatten(read('investing'));
    const parts = ko.future.disclaimer.split('. ');
    const sentence = parts[parts.length - 1];
    expect(sentence.length).toBeGreaterThan(10);
    expect(investing).toContain(sentence);
  });

  it('reads listing facts from the variables, not from fixed copy', () => {
    const data = flatten(read('data'));
    expect(data).toContain('3,972');
    expect(data).toContain(VARS.listingDate);
  });
});
