import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { SOURCES } from '@/config/data-sources';
import { LEGAL } from '@/config/legal';
import type { MailEnv } from '@/lib/legal';
import { contactMailto, copyrightLine, copyrightYears } from '@/lib/legal';
import { listingInfo } from '@/services/instruments/search';
import type { LegalVars } from '@/strings/ko';
import { ko } from '@/strings/ko';

import { buildSourceFacts } from './facts';

/** The app version from app.json, as built into this binary or bundle. */
export const appVersion = Constants.expoConfig?.version ?? '—';

/** "iOS 26.1", "Android 35", "웹": what a contact mail says about the device, and nothing more. */
export function platformName(): string {
  const os = Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'other';
  return os === 'ios' || os === 'android' ? `${ko.contact.platform[os]} ${String(Platform.Version)}` : ko.contact.platform[os];
}

export const mailEnv = (): MailEnv => ({ version: appVersion, platform: platformName() });

export const contactHref = () =>
  contactMailto(
    LEGAL.contactEmail,
    { subject: ko.contact.subject, version: ko.contact.mailVersion, platform: ko.contact.mailPlatform },
    mailEnv(),
  );

/** "© 2026 나이테. All rights reserved.", the year range following the device clock. */
export const copyright = () => copyrightLine(LEGAL.holder, copyrightYears(LEGAL.firstYear, new Date().getFullYear()));

/** What this build does with data sources, for the notices and 설정. */
export const appSourceFacts = () => buildSourceFacts(SOURCES, listingInfo);

export const legalVars = (): LegalVars => ({ holder: LEGAL.holder, email: LEGAL.contactEmail, sources: appSourceFacts() });
