// The bundled KRX listing (scripts/build-krx-listing.mjs), when this build ships it.
// EXPO_PUBLIC_NAITE_KRX_LISTING=off makes the condition a constant at bundle time, so the bundler
// drops the require and the file is not in the app at all. parseSources uses the same rule.

export type KrxListing = { generatedAt: string; source: string; counts: { total: number }; items: unknown[] };

export const KRX_LISTING: KrxListing | null =
  // require, not import: a static import would always be bundled.
  process.env.EXPO_PUBLIC_NAITE_KRX_LISTING === 'off' ? null : (require('../../../assets/data/krx-listing.json') as KrxListing);
