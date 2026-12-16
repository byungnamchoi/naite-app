import type { ConfigContext } from 'expo/config';

/**
 * app.json is the app's config; this file only adds two things on top of it. With neither
 * variable set (native builds, EAS as configured, `npx expo start`, a plain
 * `npx expo export --platform web`) it returns app.json unchanged.
 *
 * NAITE_WEB_BASE_URL=/naite/app, for the web demo (scripts/build-demo.mjs): every bundled script,
 * asset and expo-router link starts with that path (experiments.baseUrl, applied by `expo export`
 * only).
 *
 * EXPO_PUBLIC_NAITE_SYNC=firebase, a build with sync (src/config/data-sources.ts): the iOS privacy
 * manifest lists what an account sends to Firebase, the email address and the account's user ID,
 * linked to the user, for app functionality, never for tracking. The records go up end-to-end
 * encrypted and are not listed (docs/release-checklist.md, "기기 간 동기화").
 */
export default ({ config }: ConfigContext): ConfigContext['config'] => {
  let out = config;
  const baseUrl = process.env.NAITE_WEB_BASE_URL;
  if (baseUrl) {
    if (!/^(\/[a-z0-9._-]+)+$/i.test(baseUrl)) {
      throw new Error(`NAITE_WEB_BASE_URL: use a path like /naite/app (leading slash, no trailing slash), not "${baseUrl}"`);
    }
    out = { ...out, experiments: { ...out.experiments, baseUrl } };
  }
  if (process.env.EXPO_PUBLIC_NAITE_SYNC === 'firebase') {
    const account = (type: string) => ({
      NSPrivacyCollectedDataType: type,
      NSPrivacyCollectedDataTypeLinked: true,
      NSPrivacyCollectedDataTypeTracking: false,
      NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
    });
    const manifest = out.ios?.privacyManifests;
    out = {
      ...out,
      ios: {
        ...out.ios,
        privacyManifests: {
          ...manifest,
          NSPrivacyCollectedDataTypes: [account('NSPrivacyCollectedDataTypeEmailAddress'), account('NSPrivacyCollectedDataTypeUserID')],
        },
      },
    };
  }
  return out;
};
