#!/usr/bin/env node
// Checks the data-source settings (EXPO_PUBLIC_NAITE_*) a build is about to bake in, and exits 1
// when they are unreadable or when a store build (EXPO_PUBLIC_NAITE_RELEASE=store) would use an
// unofficial source. EAS runs it after installing packages (package.json "eas-build-post-install"),
// so such a build stops there instead of shipping; the app makes the same check when it starts.
//
//   node scripts/check-release.mjs
//   EXPO_PUBLIC_NAITE_RELEASE=store EXPO_PUBLIC_NAITE_QUOTES=yahoo-unofficial node scripts/check-release.mjs   # exits 1
import { register } from 'node:module';

register('./lib/ts-alias.mjs', import.meta.url);

try {
  const { SOURCES, SOURCE_ERRORS, RELEASE, describeSources } = await import('../src/config/data-sources.ts');
  if (SOURCE_ERRORS.length > 0) {
    console.error(`Data-source settings not understood:\n  ${SOURCE_ERRORS.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`data sources: ${describeSources(SOURCES)} (release=${RELEASE})`);
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
