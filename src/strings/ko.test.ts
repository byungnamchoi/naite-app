import { describe, expect, it } from 'vitest';

import type { DataSources } from '@/config/data-sources';
import { DEFAULT_SOURCES, PERSONAL_YAHOO_SOURCES, sourceFacts } from '@/config/data-sources';
import type { LegalDocKey } from '@/config/legal';
import { LEGAL, LEGAL_DOCS } from '@/config/legal';

import type { LegalDoc, LegalVars } from './ko';
import { ko } from './ko';

const LISTING = { date: '2026년 12월 8일', source: 'KIS master files', count: 3972 };
const varsFor = (s: DataSources): LegalVars => ({ holder: LEGAL.holder, email: LEGAL.contactEmail, sources: sourceFacts(s, LISTING, 62) });
const VARS = varsFor(DEFAULT_SOURCES);

const readWith = (vars: LegalVars, key: LegalDocKey): LegalDoc => ko.legal.docs[key](vars);
const read = (key: LegalDocKey): LegalDoc => readWith(VARS, key);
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
  // Prices can be days old; the app says where each came from and when ("직접 입력한 가격 · 12월 9일").
  it('never calls a price real-time', () => {
    const text = allText(ko);
    expect(text.length).toBeGreaterThan(500);
    expect(text.some((t) => t.includes('직접 입력한 가격'))).toBe(true);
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
    expect(data).toContain(LISTING.date);
  });
});

describe('legal notices follow the build', () => {
  const manual = VARS;
  const yahoo = varsFor(PERSONAL_YAHOO_SOURCES);
  const all = (vars: LegalVars) => LEGAL_DOCS.map((k) => flatten(readWith(vars, k))).join('\n');

  it('names Yahoo only in a personal build that turns it on', () => {
    expect(flatten(readWith(yahoo, 'privacy'))).toContain('Yahoo Finance에 다음만 보내요');
    expect(flatten(readWith(yahoo, 'data'))).toContain('비공식');
    expect(flatten(readWith(yahoo, 'trademarks'))).toContain('Yahoo의 상표');
  });

  it('says nothing leaves the device in the default build, and names no source it does not use', () => {
    const privacy = readWith(manual, 'privacy');
    const offDevice = privacy.sections.find((s) => s.heading === '기기 밖으로 나가는 정보');
    expect(offDevice?.body[0]).toMatch(/^없어요\. 이 앱은 시세를 자동으로 받아오지 않아요\./);
    expect(all(manual)).not.toMatch(/Yahoo|비공식|KRW=X|받아 온 시세|시세를 받을/);
    expect(flatten(readWith(manual, 'data'))).toContain('이 앱은 시세를 자동으로 받아오지 않아요');
    expect(flatten(readWith(manual, 'terms'))).toContain('이 앱은 시세를 자동으로 받아오지 않아요');
  });

  it('leaves the KRX listing out when the build does not ship it', () => {
    const noListing = varsFor({ ...DEFAULT_SOURCES, krxListing: false });
    const data = flatten(readWith(noListing, 'data'));
    expect(data).not.toContain('3,972');
    expect(data).not.toContain('KIND');
    expect(data).toContain('국내 종목 목록이 들어 있지 않아요');
  });

  it('names the proxy that receives the rate request when only the rate is fetched', () => {
    const vars = varsFor({ ...DEFAULT_SOURCES, fx: { provider: 'exim-proxy', baseUrl: 'https://fx.example.com' } });
    const privacy = flatten(readWith(vars, 'privacy'));
    expect(privacy).toContain('한국수출입은행(나이테가 운영하는 중계 서버 fx.example.com 경유)에 다음만 보내요');
    expect(privacy).not.toContain('Yahoo');
    expect(flatten(readWith(vars, 'data'))).toContain('종목 가격은 이용자가');
    expect(flatten(readWith(vars, 'data'))).toContain('앱의 환율은 거래소에서');
    expect(flatten(readWith(vars, 'terms'))).toContain('환율은 다른 서비스에서');
  });

  it('uses the right particle after each word', () => {
    expect(all(yahoo)).toContain('시세와 환율은');
    expect(all(manual)).toContain('종목 가격과 원/달러 환율은');
    expect(all(varsFor({ ...PERSONAL_YAHOO_SOURCES, fx: 'manual' }))).toContain('시세는 다른 서비스에서');
  });
});
