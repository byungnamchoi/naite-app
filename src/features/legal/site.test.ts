import { describe, expect, it } from 'vitest';

import listingJson from '@/assets/data/krx-listing.json';

import type { DataSources } from '@/config/data-sources';
import { DEFAULT_SOURCES, LOCAL_SOURCES, PERSONAL_YAHOO_SOURCES } from '@/config/data-sources';
import { LEGAL, SITE_DOCS, SITE_PAGES } from '@/config/legal';
import { escapeHtml } from '@/lib/legal-html';
import { ACCOUNT_DELETION_ID, ko } from '@/strings/ko';

import type { ListingSummary } from './facts';
import { buildSourceFacts } from './facts';
import { buildSite, SOURCES_META } from './site';
// The committed pages, as text (Vite's ?raw).
import committedIndex from '../../../site/index.html?raw';
import committedInvesting from '../../../site/investing.html?raw';
import committedPrivacy from '../../../site/privacy.html?raw';
import committedTerms from '../../../site/terms.html?raw';

const LISTING: ListingSummary = { generatedAt: listingJson.generatedAt, source: listingJson.source, count: listingJson.counts.total };
// A made-up Firebase project: the shape of a Web API key, not a real one.
const API_KEY = 'AIzaTestKeyNotReal_0123456789abcdefghij';
const SYNC_SOURCES: DataSources = {
  ...DEFAULT_SOURCES,
  sync: { provider: 'firebase', firebase: { apiKey: API_KEY, projectId: 'naite-test', location: 'asia-northeast3', emulator: null } },
};
const listingFor = (s: DataSources) => (s.krxListing ? LISTING : null);

const inApp = (sources: DataSources, key: (typeof SITE_DOCS)[number]) =>
  ko.legal.docs[key]({ holder: LEGAL.holder, email: LEGAL.contactEmail, sources: buildSourceFacts(sources, listingFor(sources)) });

describe.each([
  ['default (manual prices, Frankfurter rates)', DEFAULT_SOURCES],
  ['default without the KRX listing', { ...DEFAULT_SOURCES, krxListing: false }],
  ['no requests at all', LOCAL_SOURCES],
  ['personal Yahoo', PERSONAL_YAHOO_SOURCES],
  ['with sync', SYNC_SOURCES],
] as const)('site pages, %s build', (_, sources) => {
  const pages = buildSite(sources, listingFor(sources));

  it('has the index and one page per published notice', () => {
    expect(Object.keys(pages).sort()).toEqual(['index.html', ...Object.values(SITE_PAGES)].sort());
  });

  it.each(SITE_DOCS)('%s carries every section, paragraph and list item of the in-app text, escaped', (key) => {
    const html = pages[SITE_PAGES[key]];
    const d = inApp(sources, key);
    const texts = [d.title, d.summary, ...d.sections.flatMap((s) => [s.heading, ...s.body.flat()])];
    expect(texts.filter((t) => !html.includes(escapeHtml(t)))).toEqual([]);
    expect(html.match(/<h2>/g)).toHaveLength(d.sections.length);
  });

  it('the index lists every notice and the support contact', () => {
    const html = pages['index.html'];
    for (const key of SITE_DOCS) expect(html).toContain(`<a href="${SITE_PAGES[key]}">${escapeHtml(ko.legal.titles[key])}</a>`);
    expect(html).toContain(`<a href="mailto:${LEGAL.contactEmail}">${LEGAL.contactEmail}</a>`);
  });
});

describe('site pages follow the build', () => {
  it('the default build names Frankfurter as the only recipient, and no price service', () => {
    const privacy = buildSite(DEFAULT_SOURCES, LISTING)['privacy.html'];
    expect(privacy).not.toMatch(/Yahoo|비공식/);
    expect(privacy).toContain('Frankfurter에 다음만 보내요');
    expect(privacy).toContain('api.frankfurter.dev');
  });

  it('a build with every slot local says nothing leaves the device', () => {
    const privacy = buildSite(LOCAL_SOURCES, LISTING)['privacy.html'];
    expect(privacy).not.toMatch(/Yahoo|Frankfurter|비공식/);
    expect(privacy).toContain('이 앱은 시세를 자동으로 받아오지 않아요');
  });

  it('a personal Yahoo build names Yahoo Finance as the recipient', () => {
    expect(buildSite(PERSONAL_YAHOO_SOURCES, LISTING)['privacy.html']).toContain('Yahoo Finance');
  });

  it('a build with sync says who keeps the account and the sealed records, where, and how to delete them', () => {
    const pages = buildSite(SYNC_SOURCES, LISTING);
    const privacy = pages['privacy.html'];
    expect(privacy).toContain('Google Firebase에 다음만 보내요');
    expect(privacy).toContain('개인정보의 국외 이전');
    expect(privacy).toContain('Google Cloud asia-northeast3 지역');
    // Google Play's account-deletion link points here, without the app.
    expect(privacy).toContain(`<section id="${ACCOUNT_DELETION_ID}">\n<h2>계정과 동기화 데이터 지우기</h2>`);
    expect(privacy).toContain(`${LEGAL.contactEmail}로 ‘나이테 계정 삭제’를 요청해 주세요`);
    // The Web API key is not a secret, but the published pages have no use for it.
    for (const html of Object.values(pages)) expect(html).not.toContain(API_KEY);
  });

  it('a build without sync says nothing about accounts beyond that there are none', () => {
    const all = Object.values(buildSite(DEFAULT_SOURCES, LISTING)).join('\n');
    expect(all).not.toMatch(/Firebase|동기화|국외 이전/);
    expect(all).toContain('회원 가입, 로그인, 계정이 없어요.');
  });
});

describe('the committed site/ is current', () => {
  // Rebuilt with the settings it records; a change to the notices without `node scripts/build-site.mjs` fails here.
  const committed: Record<string, string> = {
    'index.html': committedIndex,
    'investing.html': committedInvesting,
    'privacy.html': committedPrivacy,
    'terms.html': committedTerms,
  };
  const read = (file: string) => committed[file];
  const meta = new RegExp(`<meta name="${SOURCES_META}" content="([^"]*)">`).exec(read('index.html'));
  const unescape = (s: string) =>
    s
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  const recorded = JSON.parse(unescape(meta?.[1] ?? 'null')) as DataSources;

  it('covers every page the build writes', () => {
    expect(Object.keys(committed).sort()).toEqual(Object.keys(buildSite(recorded, listingFor(recorded))).sort());
  });

  it.each(['index.html', ...Object.values(SITE_PAGES)])('%s matches a fresh render', (file) => {
    expect(read(file)).toBe(buildSite(recorded, listingFor(recorded))[file]);
  });
});
