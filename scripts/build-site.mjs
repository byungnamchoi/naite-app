#!/usr/bin/env node
// Writes the legal notices as static web pages to site/: index.html (with the support contact),
// privacy.html, terms.html and investing.html. The text is src/strings/ko.ts, the same the app
// shows, worded for the same data-source settings (EXPO_PUBLIC_NAITE_*, README "가격과 시세 출처 설정").
// Run it with the settings of the build you ship (the default is the store build: prices typed
// by hand, nothing sent), then commit site/:
//
//   npm run site
//
// Rerunnable: every run rewrites the four pages from scratch and touches nothing else.
// src/features/legal/site.test.ts fails when the committed pages no longer match the text.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';

register('./lib/ts-alias.mjs', import.meta.url);

const { SOURCES, SOURCE_ERRORS, describeSources } = await import('../src/config/data-sources.ts');
const { buildSite } = await import('../src/features/legal/site.ts');

if (SOURCE_ERRORS.length > 0) {
  console.error(`Data-source settings not understood:\n  ${SOURCE_ERRORS.join('\n  ')}`);
  process.exit(1);
}

const root = new URL('../', import.meta.url);
const read = () => JSON.parse(readFileSync(new URL('assets/data/krx-listing.json', root), 'utf8'));
const listing = SOURCES.krxListing ? (({ generatedAt, source, counts }) => ({ generatedAt, source, count: counts.total }))(read()) : null;

const out = new URL('site/', root);
mkdirSync(out, { recursive: true });
const pages = buildSite(SOURCES, listing);
for (const [file, html] of Object.entries(pages)) writeFileSync(new URL(file, out), html);
console.log(`site/: ${Object.keys(pages).join(', ')} (${describeSources(SOURCES)})`);
