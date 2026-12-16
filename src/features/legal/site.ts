// The notices as the web pages in site/ (scripts/build-site.mjs writes them; site.test.ts checks
// the committed copy still matches). Same text and same data-source facts as the app build.
// Pure: no React, no device APIs.

import type { DataSources } from '@/config/data-sources';
import { LEGAL, SITE_DOCS, SITE_PAGES } from '@/config/legal';
import { formatYmd } from '@/lib/format';
import { copyrightLine, copyrightYears } from '@/lib/legal';
import type { SiteChrome } from '@/lib/legal-html';
import { renderDocPage, renderIndexPage } from '@/lib/legal-html';
import type { LegalVars } from '@/strings/ko';
import { ko } from '@/strings/ko';
import { themes } from '@/ui/tokens';

import type { ListingSummary } from './facts';
import { buildSourceFacts } from './facts';

/** The page metadata that records which data-source settings the text was made with. */
export const SOURCES_META = 'naite-sources';

/**
 * The settings as the pages record them. The Firebase Web API key is not a secret (the app
 * carries it), but the text does not depend on it, so the published pages leave it out.
 */
export function recordedSources(s: DataSources): DataSources {
  return s.sync === 'off' ? s : { ...s, sync: { ...s.sync, firebase: { ...s.sync.firebase, apiKey: '' } } };
}

/**
 * Every page in site/, by file name. The copyright year is the effective date's year, not
 * today's, so the same settings always give the same bytes.
 */
export function buildSite(sources: DataSources, listing: ListingSummary | null): Record<string, string> {
  const vars: LegalVars = { holder: LEGAL.holder, email: LEGAL.contactEmail, sources: buildSourceFacts(sources, listing) };
  const docs = SITE_DOCS.map((key) => ({ key, file: SITE_PAGES[key], doc: ko.legal.docs[key](vars) }));
  const app = LEGAL.holder;
  const chrome: SiteChrome = {
    app,
    skip: ko.site.skip,
    navLabel: ko.site.nav,
    nav: docs.map((d) => ({ file: d.file, label: d.doc.title })),
    footer: [ko.footer.notice, copyrightLine(LEGAL.holder, copyrightYears(LEGAL.firstYear, Number(LEGAL.effectiveDate.slice(0, 4))))],
    meta: { [SOURCES_META]: JSON.stringify(recordedSources(sources)) },
    palettes: themes,
  };
  const effective = ko.legal.effective(formatYmd(LEGAL.effectiveDate));
  const pages: Record<string, string> = {
    'index.html': renderIndexPage(chrome, 'index.html', {
      title: ko.site.indexTitle(app),
      pageTitle: ko.site.indexTitle(app),
      intro: ko.site.indexIntro(app),
      docsHeading: ko.site.docsHeading,
      docs: docs.map((d) => ({ file: d.file, title: d.doc.title, summary: d.doc.summary })),
      contact: { heading: ko.contact.title, body: ko.contact.body, label: ko.contact.address, email: LEGAL.contactEmail },
    }),
  };
  for (const d of docs) pages[d.file] = renderDocPage(chrome, d.file, ko.site.pageTitle(d.doc.title, app), d.doc, effective);
  return pages;
}
