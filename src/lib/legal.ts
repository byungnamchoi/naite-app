// Pure helpers for the legal notices and the contact mail. No React, no device APIs.

/** "2026" in the first year, "2026–2028" after; never earlier than the first year, even with a wrong clock. */
export function copyrightYears(firstYear: number, currentYear: number): string {
  return currentYear > firstYear ? `${firstYear}–${currentYear}` : String(firstYear);
}

export const copyrightLine = (holder: string, years: string) => `© ${years} ${holder}. All rights reserved.`;

/** RFC 6068 mailto: subject and body percent-encoded, line breaks as CRLF. */
export function mailtoHref(to: string, subject: string, body: string): string {
  const enc = (s: string) => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'));
  return `mailto:${to}?subject=${enc(subject)}&body=${enc(body)}`;
}

/** What a contact mail may carry about the sender: the app version and the platform, nothing else. */
export type MailEnv = { version: string; platform: string };

/**
 * The prefilled contact mail. It reads exactly two fields of `env`, so whatever else a caller
 * passes (ledger data included) cannot reach the mail. `labels` comes from the Korean copy.
 */
export function contactMailto(to: string, labels: { subject: string; version: string; platform: string }, env: MailEnv): string {
  const body = ['', '', '', '---', `${labels.version}: ${env.version}`, `${labels.platform}: ${env.platform}`].join('\n');
  return mailtoHref(to, labels.subject, body);
}
