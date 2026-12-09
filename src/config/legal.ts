// Who the legal notices name and how to reach them. Every screen, the footer and the
// contact mail read these values; change them here only (see README "법적 고지").

export const LEGAL = {
  /** Copyright holder, as in "© 2026 나이테. All rights reserved." */
  holder: '나이테',
  /** Issues and inquiries. Shown in 정보, 문의 and the policies. */
  contactEmail: 'throw111@naver.com',
  /** First release year; the copyright line runs from here to the current year. */
  firstYear: 2026,
  /** When the current terms and privacy policy took effect. Update with any change to their text. */
  effectiveDate: '2026-12-09',
} as const;

/** The long-form notices, each its own screen at /legal/<key>. */
export const LEGAL_DOCS = ['terms', 'privacy', 'investing', 'data', 'trademarks'] as const;
export type LegalDocKey = (typeof LEGAL_DOCS)[number];

export const isLegalDoc = (x: unknown): x is LegalDocKey => typeof x === 'string' && (LEGAL_DOCS as readonly string[]).includes(x);
