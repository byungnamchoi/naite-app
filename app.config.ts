import type { ConfigContext } from 'expo/config';

/**
 * app.json is the app's config; this file only adds a web sub-path on top of it, for the web
 * demo (scripts/build-demo.mjs). With NAITE_WEB_BASE_URL unset (native builds, EAS,
 * `npx expo start`, a plain `npx expo export --platform web`) it returns app.json unchanged.
 *
 * NAITE_WEB_BASE_URL=/naite/app: every bundled script, asset and expo-router link starts with
 * that path (experiments.baseUrl, applied by `expo export` only).
 */
export default ({ config }: ConfigContext): ConfigContext['config'] => {
  const baseUrl = process.env.NAITE_WEB_BASE_URL;
  if (!baseUrl) return config;
  if (!/^(\/[a-z0-9._-]+)+$/i.test(baseUrl)) {
    throw new Error(`NAITE_WEB_BASE_URL: use a path like /naite/app (leading slash, no trailing slash), not "${baseUrl}"`);
  }
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
