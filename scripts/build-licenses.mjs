#!/usr/bin/env node
// Regenerates assets/data/licenses.json, the 오픈소스 라이선스 screen's data, from the
// installed production dependencies (npm's own `.prod` set: everything `npm install
// --omit=dev` keeps, transitive ones included). For each package: name, version, SPDX
// license, the LICENSE/COPYING text it ships (stored once per distinct text) and a link.
//
//   node scripts/build-licenses.mjs
//
// Needs Node 22.18+ (runs src/lib/licenses.ts through Node's TypeScript type stripping).
// Prints packages with no license and copyleft ones; review those before a release.
// Rerun after adding, removing or upgrading a dependency.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Node notes that the .ts file has no package "type"; it parses fine as ESM, so that one note is muted.
process.removeAllListeners('warning');
process.on('warning', (w) => w.code !== 'MODULE_TYPELESS_PACKAGE_JSON' && console.warn(`${w.name}: ${w.message}`));
const { buildLicenseAsset } = await import('../src/lib/licenses.ts');

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = new URL('../assets/data/licenses.json', import.meta.url);
const LICENSE_FILE = /^(licen[cs]e|copying)([-.](md|txt|markdown|mit|apache|bsd))*$/i;

const installed = JSON.parse(execFileSync('npm', ['query', '.prod'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));

function licenseText(dir) {
  let files;
  try {
    files = readdirSync(dir);
  } catch {
    return null;
  }
  const file = files.filter((f) => LICENSE_FILE.test(f)).sort()[0];
  return file ? readFileSync(join(dir, file), 'utf8') : null;
}

const packages = installed
  // `location` is '' for this app itself, which is not a dependency.
  .filter((p) => p.location !== '' && typeof p.name === 'string' && typeof p.version === 'string' && typeof p.path === 'string')
  .map((p) => ({
    name: p.name,
    version: p.version,
    license: p.license,
    licenses: p.licenses,
    repository: p.repository,
    homepage: p.homepage,
    licenseText: licenseText(p.path),
  }));

const { asset, flags } = buildLicenseAsset(packages, {
  generatedAt: new Date().toISOString().slice(0, 10),
  generator: 'scripts/build-licenses.mjs',
  source: 'npm query .prod (installed production dependencies, transitive included)',
});

writeFileSync(OUT, `${JSON.stringify(asset)}\n`);
const bytes = readFileSync(OUT).length;
console.log(`${asset.packages.length} packages, ${asset.texts.length} distinct license texts, ${Math.round(bytes / 1024)} KB`);
console.log(`no license (${flags.missing.length}):${flags.missing.map((m) => `\n  ${m}`).join('') || ' none'}`);
console.log(`copyleft (${flags.copyleft.length}):${flags.copyleft.map((m) => `\n  ${m}`).join('') || ' none'}`);
