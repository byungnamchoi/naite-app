/**
 * The web demo (README "웹 체험판", scripts/build-demo.mjs): EXPO_PUBLIC_NAITE_DEMO=1 at build
 * time shows the 체험판 notice above the web tabs. Unset or any other value is an ordinary build.
 */
export const DEMO = process.env.EXPO_PUBLIC_NAITE_DEMO === '1';
