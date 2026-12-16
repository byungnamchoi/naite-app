#!/usr/bin/env node
// Builds the web demo (README "웹 체험판"): the web app exported to be served from a sub-path of a
// static host with no rewrites, such as GitHub Pages, with the 체험판 notice turned on.
//
//   npm run demo                                   # → dist-demo/, for https://byungnamchoi.github.io/naite/app/
//   npm run demo -- --out <dir> --base /naite/app --origin https://byungnamchoi.github.io
//                   --site-url https://byungnamchoi.github.io/naite/
//
// The contents of --out go to <origin><base>/. Steps:
// 1. `expo export --platform web` with NAITE_WEB_BASE_URL=<base> (app.config.ts → experiments.baseUrl)
//    and the store build's data sources plus EXPO_PUBLIC_NAITE_DEMO=1.
// 2. index.html gets noindex, share tags (title, description, image) and the home screen icon;
//    og.png and apple-touch-icon.png are the app icon.
// 3. Every route gets its own copy of index.html (ledger.html, legal/privacy.html, ...), so a
//    reload or a shared deep link is answered with the app, not the host's 404. The router reads
//    the address once the script loads.
// Rerunnable: --out is emptied first, and only if it is empty or an earlier export (has _expo/).
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

register('./lib/ts-alias.mjs', import.meta.url);

const root = fileURLToPath(new URL('../', import.meta.url));
const { values: args } = parseArgs({
  options: {
    out: { type: 'string', default: process.env.NAITE_DEMO_OUT ?? 'dist-demo' },
    base: { type: 'string', default: '/naite/app' },
    origin: { type: 'string', default: 'https://byungnamchoi.github.io' },
    'site-url': { type: 'string', default: 'https://byungnamchoi.github.io/naite/' },
  },
});
const out = resolve(root, args.out);
const base = args.base.replace(/\/+$/, '');
const origin = args.origin.replace(/\/+$/, '');
const appUrl = `${origin}${base}/`;

if (!/^(\/[a-z0-9._-]+)+$/i.test(base)) fail(`--base: use a path like /naite/app, not "${args.base}"`);
if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin)) fail(`--origin: use https://host, not "${args.origin}"`);

const env = {
  ...process.env,
  NAITE_WEB_BASE_URL: base,
  EXPO_PUBLIC_NAITE_DEMO: '1',
  EXPO_PUBLIC_NAITE_RELEASE: 'store',
  EXPO_PUBLIC_NAITE_QUOTES: 'manual',
  EXPO_PUBLIC_NAITE_FX: 'frankfurter',
  EXPO_PUBLIC_NAITE_SEARCH: 'off',
  EXPO_PUBLIC_NAITE_KRX_LISTING: 'on',
  EXPO_PUBLIC_NAITE_SITE_URL: args['site-url'],
  // The demo never signs in. Blank the Firebase values too, so a shell that has them set does not
  // bake the project into the demo's bundle.
  EXPO_PUBLIC_NAITE_SYNC: 'off',
  EXPO_PUBLIC_NAITE_FIREBASE_API_KEY: '',
  EXPO_PUBLIC_NAITE_FIREBASE_PROJECT_ID: '',
  EXPO_PUBLIC_NAITE_FIREBASE_LOCATION: '',
  EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR: '',
  EXPO_PUBLIC_NAITE_FIREBASE_FIRESTORE_EMULATOR: '',
};

// The same settings check an EAS build runs.
run('node', ['scripts/check-release.mjs']);

if (existsSync(out)) {
  const entries = readdirSync(out);
  if (entries.length > 0 && !entries.includes('_expo')) fail(`${out} is not empty and is not an earlier export; pick another --out`);
  rmSync(out, { recursive: true });
}
run('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out]);

// The settings are inlined into the bundle: the site address proves this export used them.
const js = walk(join(out, '_expo')).filter((f) => f.endsWith('.js'));
if (!js.some((f) => readFileSync(f, 'utf8').includes(new URL(args['site-url']).host))) {
  fail('the bundle does not contain --site-url; a stale Metro cache? Run `npx expo export --clear` once and retry');
}

const { ko } = await import('../src/strings/ko.ts');
const { LEGAL_DOCS } = await import('../src/config/legal.ts');

copyFileSync(join(root, 'assets/images/icon.png'), join(out, 'og.png'));
// Safari's "Add to Home Screen" takes this as the icon and scales it down; it is opaque, as iOS wants.
copyFileSync(join(root, 'assets/images/icon.png'), join(out, 'apple-touch-icon.png'));
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const meta = [
  ['name', 'robots', 'noindex'],
  ['name', 'description', ko.demo.description],
  ['property', 'og:type', 'website'],
  ['property', 'og:locale', 'ko_KR'],
  ['property', 'og:title', ko.demo.pageTitle],
  ['property', 'og:description', ko.demo.description],
  ['property', 'og:url', appUrl],
  ['property', 'og:image', `${appUrl}og.png`],
  ['property', 'og:image:width', '1024'],
  ['property', 'og:image:height', '1024'],
  ['property', 'og:image:alt', ko.demo.pageTitle],
  ['name', 'twitter:card', 'summary'],
  ['name', 'apple-mobile-web-app-title', ko.demo.pageTitle],
]
  .map(([key, name, content]) => `<meta ${key}="${name}" content="${attr(content)}">`)
  .concat(`<link rel="apple-touch-icon" href="${appUrl}apple-touch-icon.png">`)
  .join('\n');
const indexPath = join(out, 'index.html');
const html = readFileSync(indexPath, 'utf8').replace('</head>', `${meta}\n</head>`);
writeFileSync(indexPath, html);

// One file per route, from src/app. A dynamic segment needs its values listed here.
const DYNAMIC = { doc: LEGAL_DOCS };
const paths = routes(join(root, 'src/app'), []);
for (const path of paths) {
  const file = join(out, `${path}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const files = walk(out);
const bytes = files.reduce((n, f) => n + statSync(f).size, 0);
console.log(`\nweb demo: ${relative(root, out).startsWith('..') ? out : relative(root, out)} → ${appUrl}`);
console.log(`  routes: / ${paths.map((p) => `/${p}`).join(' ')}`);
console.log(`  ${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
console.log('  hosting: the site root needs .nojekyll (the export has _expo/); see README "웹 체험판"');

/** Route paths (no leading slash, not the index) for the screens under `dir`. */
function routes(dir, segments) {
  const found = new Set();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name.replace(/(\.(ios|android|web|native))?\.tsx?$/, '');
    if (name.startsWith('_') || name.startsWith('+')) continue;
    if (entry.isDirectory()) {
      const next = /^\(.+\)$/.test(name) ? [segments] : expand(name).map((s) => [...segments, s]);
      for (const segs of next) for (const p of routes(join(dir, entry.name), segs)) found.add(p);
    } else if (/\.tsx?$/.test(entry.name)) {
      if (name === 'index') {
        if (segments.length > 0) found.add(segments.join('/'));
      } else for (const s of expand(name)) found.add([...segments, s].join('/'));
    }
  }
  return [...found].sort();
}

function expand(segment) {
  const param = /^\[(.+)\]$/.exec(segment)?.[1];
  if (!param) return [segment];
  if (!DYNAMIC[param]) fail(`src/app has a [${param}] route; list its values in DYNAMIC in scripts/build-demo.mjs`);
  return DYNAMIC[param];
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { cwd: root, env, stdio: 'inherit' });
  if (r.status !== 0) fail(`${cmd} ${argv.join(' ')} exited with ${r.status}`);
}

function fail(message) {
  console.error(`build-demo: ${message}`);
  process.exit(1);
}
