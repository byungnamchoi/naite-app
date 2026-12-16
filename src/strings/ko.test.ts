import { describe, expect, it } from 'vitest';

import type { DataSources } from '@/config/data-sources';
import { DEFAULT_SOURCES, LOCAL_SOURCES, PERSONAL_YAHOO_SOURCES, sourceFacts } from '@/config/data-sources';
import type { LegalDocKey } from '@/config/legal';
import { LEGAL, LEGAL_DOCS } from '@/config/legal';

import type { LegalDoc, LegalVars } from './ko';
import { ko } from './ko';

const LISTING = { date: '2026년 12월 8일', source: 'KIS master files', count: 3972 };
const varsFor = (s: DataSources): LegalVars => ({ holder: LEGAL.holder, email: LEGAL.contactEmail, sources: sourceFacts(s, LISTING, 62) });
const VARS = varsFor(DEFAULT_SOURCES);
const FIREBASE = { apiKey: 'AIzaTestKeyNotReal_0123456789abcdefghij', projectId: 'naite-test', emulator: null } as const;
const withSync = (location: 'asia-northeast3' | 'nam5'): DataSources => ({
  ...DEFAULT_SOURCES,
  sync: { provider: 'firebase', firebase: { ...FIREBASE, location } },
});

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
  const standard = VARS;
  const local = varsFor(LOCAL_SOURCES);
  const yahoo = varsFor(PERSONAL_YAHOO_SOURCES);
  const all = (vars: LegalVars) => LEGAL_DOCS.map((k) => flatten(readWith(vars, k))).join('\n');

  it('names Yahoo only in a personal build that turns it on', () => {
    expect(flatten(readWith(yahoo, 'privacy'))).toContain('Yahoo Finance에 다음만 보내요');
    expect(flatten(readWith(yahoo, 'data'))).toContain('비공식');
    expect(flatten(readWith(yahoo, 'trademarks'))).toContain('Yahoo의 상표');
  });

  it('says nothing leaves the device in a build with every slot local, and names no source', () => {
    const privacy = readWith(local, 'privacy');
    const offDevice = privacy.sections.find((s) => s.heading === '기기 밖으로 나가는 정보');
    expect(offDevice?.body[0]).toMatch(/^없어요\. 이 앱은 시세를 자동으로 받아오지 않아요\./);
    expect(all(local)).not.toMatch(/Yahoo|Frankfurter|비공식|KRW=X|받아 온 시세|시세를 받을|참고 환율/);
    expect(flatten(readWith(local, 'data'))).toContain('이 앱은 시세를 자동으로 받아오지 않아요');
    expect(flatten(readWith(local, 'terms'))).toContain('이 앱은 시세를 자동으로 받아오지 않아요');
  });

  it('names Frankfurter, what it receives, the IP address and the switch in the default build', () => {
    const privacy = flatten(readWith(standard, 'privacy'));
    expect(privacy).toContain('Frankfurter에 다음만 보내요');
    expect(privacy).toContain('참고 환율을 받을 통화 코드(KRW, USD, JPY, EUR)');
    expect(privacy).toContain('기록, 금액, 수량, 종목, 메모, 분류, 기록 날짜, 기기 정보는 보내지 않고');
    expect(privacy).toContain('api.frankfurter.dev');
    expect(privacy).toContain('IP 주소');
    expect(privacy).toContain('‘환율 자동으로 받기’를 끄면 환율 요청을 보내지 않아요. 그러면 앱이 스스로 인터넷에 보내는 요청이 없어요.');
    expect(privacy).toContain('앱 잠금과 ‘환율 자동으로 받기’ 설정');
    const data = flatten(readWith(standard, 'data'));
    expect(data).toContain('출처: Frankfurter, 유럽중앙은행 등 각 기관의 참고 환율');
    expect(data).toContain('어느 한 기관의 공식 환율은 아니에요');
    expect(data).toContain('종목 가격은 이용자가');
    expect(data).not.toContain('CORS');
    expect(flatten(readWith(standard, 'terms'))).toContain('환율은 다른 서비스에서 받아 오기 때문에');
    expect(flatten(readWith(standard, 'terms'))).toContain('종목 가격은 이용자가 직접 넣은 값이에요');
    expect(flatten(readWith(standard, 'investing'))).toContain('참고 환율도 실제로 환전할 때의 환율과 달라요');
    expect(all(standard)).not.toMatch(/Yahoo|비공식|KRW=X|받아 온 시세|시세를 받을/);
  });

  it('says nothing about sync, accounts or transfers abroad in a build without it', () => {
    expect(all(standard)).not.toMatch(/Firebase|동기화|국외 이전|계정을 만들/);
    expect(flatten(readWith(standard, 'terms'))).toContain('회원 가입도 없어요.');
    expect(flatten(readWith(standard, 'privacy'))).toContain('회원 가입, 로그인, 계정이 없어요.');
  });

  it('says what sync collects, where it goes, that nobody can read the records, and how to delete them', () => {
    const seoul = varsFor(withSync('asia-northeast3'));
    const privacy = flatten(readWith(seoul, 'privacy'));
    expect(privacy).toContain('Google Firebase에 다음만 보내요');
    expect(privacy).toContain('모으는 정보: 이메일 주소');
    expect(privacy).toContain('나이테 운영자와 Google을 포함해 누구도 서버에 있는 기록을 읽을 수 없어요');
    expect(privacy).toContain('동기화 암호를 잊으면 서버에 있는 사본을 누구도 되살릴 수 없어요');
    expect(privacy).toContain('이전받는 자: Google LLC (Firebase)');
    // Auth keeps accounts in the US whatever the Firestore location; records stay in Korea here.
    expect(privacy).toContain('접속 정보(IP 주소 등) — 미국');
    expect(privacy).toContain('암호화한 동기화 데이터는 대한민국(Google Cloud asia-northeast3 지역)에 저장돼요.');
    expect(privacy).toContain('설정 → ‘기기 간 동기화’ → ‘계정 삭제’');
    expect(privacy).toContain(LEGAL.contactEmail);
    expect(privacy).not.toContain('회원 가입, 로그인, 계정이 없어요.');
    const terms = flatten(readWith(seoul, 'terms'));
    expect(terms).toContain('동기화 암호를 잊으면 서버에 있는 사본을 누구도 열 수 없어요');
    expect(terms).toContain('동기화는 백업을 대신하지 않아요');
    expect(flatten(readWith(seoul, 'trademarks'))).toContain('Firebase는 Google LLC의 상표예요');
  });

  it('names the country of the records as a transfer abroad when Firestore is outside Korea', () => {
    const us = flatten(readWith(varsFor(withSync('nam5')), 'privacy'));
    expect(us).toContain('암호화한 동기화 데이터 — 미국(Google Cloud nam5 지역)');
  });

  it('leaves the KRX listing out when the build does not ship it', () => {
    const noListing = varsFor({ ...DEFAULT_SOURCES, krxListing: false });
    const data = flatten(readWith(noListing, 'data'));
    expect(data).not.toContain('3,972');
    expect(data).not.toContain('KIND');
    expect(data).toContain('국내 종목 목록이 들어 있지 않아요');
  });

  it('keeps the switch sentence to rates when other requests stay on', () => {
    const privacy = flatten(readWith(yahoo, 'privacy'));
    expect(privacy).toContain('‘환율 자동으로 받기’를 끄면 환율 요청을 보내지 않아요.');
    expect(privacy).not.toContain('그러면 앱이 스스로 인터넷에 보내는 요청이 없어요');
  });

  it('uses the right particle after each word', () => {
    expect(all(yahoo)).toContain('시세와 환율은');
    expect(all(yahoo)).toContain('시세와 환율을 받지 못하거나');
    expect(all(standard)).toContain('환율을 받지 못하거나');
    expect(all(local)).toContain('종목 가격과 원/달러 환율은');
    expect(all(varsFor({ ...PERSONAL_YAHOO_SOURCES, fx: 'manual' }))).toContain('시세는 다른 서비스에서');
  });
});

describe('설정 says what leaves the device now', () => {
  it('follows 환율 자동으로 받기', () => {
    const facts = sourceFacts(DEFAULT_SOURCES, LISTING, 62);
    expect(ko.settings.about(facts, true, false)).toBe('Frankfurter에 통화 코드만 보내요. 기록은 기기 밖으로 나가지 않아요.');
    expect(ko.settings.about(facts, false, false)).toBe(
      '이 앱은 시세를 자동으로 받아오지 않아요. ‘환율 자동으로 받기’가 꺼져 있어서 가격과 환율은 직접 넣고, 어떤 정보도 기기 밖으로 나가지 않아요.',
    );
    expect(ko.settings.about(sourceFacts(LOCAL_SOURCES, LISTING, 62), true, false)).toBe(
      '이 앱은 시세를 자동으로 받아오지 않아요. 가격과 환율은 직접 넣고, 어떤 정보도 기기 밖으로 나가지 않아요.',
    );
    expect(ko.settings.about(sourceFacts(PERSONAL_YAHOO_SOURCES, LISTING, 62), false, false)).toBe(
      'Yahoo Finance에 종목 코드, 영문·숫자 검색어만 보내요. 기록은 기기 밖으로 나가지 않아요.',
    );
  });

  it('adds the sealed records only while signed in to sync', () => {
    const facts = sourceFacts(withSync('asia-northeast3'), LISTING, 62);
    expect(ko.settings.about(facts, true, false)).toBe('Frankfurter에 통화 코드만 보내요. 기록은 기기 밖으로 나가지 않아요.');
    expect(ko.settings.about(facts, false, true)).toBe(
      'Google Firebase에 로그인 정보, 이 기기에서 암호화한 기록만 보내요. 기록은 이 기기에서 암호화한 뒤에만 나가서, 받는 쪽은 내용을 볼 수 없어요.',
    );
  });
});
