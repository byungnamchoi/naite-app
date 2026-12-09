// Who the legal notices name and how to reach them. Every screen, the footer and the
// contact mail read these values; change them here only (see README "법적 고지").

/**
 * The address where site/ is hosted, from EXPO_PUBLIC_NAITE_SITE_URL at build time: https only,
 * no query or fragment, trailing slashes dropped. Anything else is null (no web links).
 */
export function siteUrlFrom(value: string | undefined): string | null {
  const v = value?.trim().replace(/\/+$/, '') ?? '';
  return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s?#]*)?$/i.test(v) ? v : null;
}

export const LEGAL = {
  /** Copyright holder, as in "© 2026 나이테. All rights reserved." */
  holder: '나이테',
  /** Issues and inquiries. Shown in 정보, 문의 and the policies. */
  contactEmail: 'throw111@naver.com',
  /** First release year; the copyright line runs from here to the current year. */
  firstYear: 2026,
  /** When the current terms and privacy policy took effect. Update with any change to their text. */
  effectiveDate: '2026-12-09',
  /**
   * Where site/ is hosted, e.g. https://<account>.github.io/naite (README "약관 웹 페이지").
   * Set EXPO_PUBLIC_NAITE_SITE_URL when building; while it is unset, 정보 shows no web links.
   */
  siteUrl: siteUrlFrom(process.env.EXPO_PUBLIC_NAITE_SITE_URL),
} as const;

/** The long-form notices, each its own screen at /legal/<key>. */
export const LEGAL_DOCS = ['terms', 'privacy', 'investing', 'data', 'trademarks'] as const;
export type LegalDocKey = (typeof LEGAL_DOCS)[number];

/** The notices published as web pages by scripts/build-site.mjs, and each one's file in site/. */
export const SITE_PAGES = { privacy: 'privacy.html', terms: 'terms.html', investing: 'investing.html' } as const satisfies Partial<
  Record<LegalDocKey, string>
>;
export type SiteDocKey = keyof typeof SITE_PAGES;
export const SITE_DOCS = Object.keys(SITE_PAGES) as SiteDocKey[];
export const siteHref = (base: string, doc: SiteDocKey) => `${base}/${SITE_PAGES[doc]}`;

export const isLegalDoc = (x: unknown): x is LegalDocKey => typeof x === 'string' && (LEGAL_DOCS as readonly string[]).includes(x);
