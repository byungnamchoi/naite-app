import { describe, expect, it } from 'vitest';

import type { RawPackage } from './licenses';
import { buildLicenseAsset, isCopyleft, licenseId, packageUrl, readLicenseAsset } from './licenses';

const META = { generatedAt: '2026-12-08', generator: 'scripts/build-licenses.mjs', source: 'npm query .prod' };
const MIT_A = 'MIT License\n\nCopyright (c) A\n\nPermission is hereby granted...';
const pkg = (p: Partial<RawPackage> & { name: string }): RawPackage => ({ version: '1.0.0', licenseText: null, ...p });

describe('license fields', () => {
  it('reads the SPDX string, the legacy object and the legacy array', () => {
    expect(licenseId({ license: 'MIT' })).toBe('MIT');
    expect(licenseId({ license: { type: 'ISC' } })).toBe('ISC');
    expect(licenseId({ licenses: [{ type: 'MIT' }, { type: 'Apache-2.0' }] })).toBe('(MIT OR Apache-2.0)');
    expect(licenseId({})).toBeNull();
  });

  it('flags copyleft licenses, also as one option of a dual license', () => {
    expect(isCopyleft('MIT')).toBe(false);
    expect(isCopyleft('(MIT OR CC0-1.0)')).toBe(false);
    expect(isCopyleft('CC-BY-4.0')).toBe(false);
    expect(isCopyleft('MPL-2.0')).toBe(true);
    expect(isCopyleft('(BSD-3-Clause OR GPL-2.0)')).toBe(true);
    expect(isCopyleft('LGPL-3.0-or-later')).toBe(true);
  });

  it('turns every repository form into a browsable https link', () => {
    expect(packageUrl({ name: 'a', repository: 'git+https://github.com/x/a.git' })).toBe('https://github.com/x/a');
    expect(packageUrl({ name: 'a', repository: 'x/a' })).toBe('https://github.com/x/a');
    expect(packageUrl({ name: 'a', repository: { url: 'git@github.com:x/mono.git', directory: 'packages/a' } })).toBe(
      'https://github.com/x/mono/tree/HEAD/packages/a',
    );
    expect(packageUrl({ name: 'a', repository: 'git://github.com/x/a.git' })).toBe('https://github.com/x/a');
    expect(packageUrl({ name: 'a', homepage: 'http://a.dev' })).toBe('https://a.dev');
    expect(packageUrl({ name: '@s/a' })).toBe('https://www.npmjs.com/package/@s/a');
  });
});

describe('building the asset', () => {
  const packages = [
    pkg({ name: 'zeta', license: 'MIT', licenseText: MIT_A }),
    pkg({ name: 'alpha', license: 'MIT', licenseText: `${MIT_A}\r\n` }),
    pkg({ name: 'alpha', license: 'MIT', licenseText: MIT_A }),
    pkg({ name: 'forge', license: '(BSD-3-Clause OR GPL-2.0)', licenseText: 'BSD text' }),
    pkg({ name: 'ghost' }),
    pkg({ name: 'private', license: 'SEE LICENSE IN LICENSE.md', licenseText: 'All rights reserved' }),
  ];
  const { asset, flags } = buildLicenseAsset(packages, META);

  it('sorts by name, drops duplicate installs and stores each text once', () => {
    expect(asset.packages.map((p) => p[0])).toEqual(['alpha', 'forge', 'ghost', 'private', 'zeta']);
    expect(asset.texts).toHaveLength(3);
    expect(asset.packages[0][3]).toBe(asset.packages[4][3]);
    expect(asset.packages[2][3]).toBe(-1);
  });

  it('reports packages with no license and copyleft ones', () => {
    expect(flags.missing).toEqual([
      'ghost@1.0.0 (no license field, no license file)',
      'private@1.0.0 (SEE LICENSE IN LICENSE.md, license file only)',
    ]);
    expect(flags.copyleft).toEqual(['forge@1.0.0 ((BSD-3-Clause OR GPL-2.0))']);
  });

  it('reads back into rows with their text and a count per license', () => {
    const list = readLicenseAsset(asset);
    expect(list.generatedAt).toBe('2026-12-08');
    expect(list.rows.map((r) => r.key)).toEqual(['alpha@1.0.0', 'forge@1.0.0', 'ghost@1.0.0', 'private@1.0.0', 'zeta@1.0.0']);
    expect(list.rows[0].text).toBe(MIT_A);
    expect(list.rows[2]).toMatchObject({ license: null, text: null, url: 'https://www.npmjs.com/package/ghost' });
    expect(list.byLicense[0]).toEqual({ license: 'MIT', count: 2 });
  });

  it('skips malformed rows and non-https links instead of trusting them', () => {
    const list = readLicenseAsset({
      texts: ['t'],
      packages: [['ok', '1', 'MIT', 0, 'https://x'], ['bad', 1], ['js', '1', 'MIT', 0, 'javascript:alert(1)'], 'x'],
    });
    expect(list.rows.map((r) => r.name)).toEqual(['ok']);
    expect(readLicenseAsset(null).rows).toEqual([]);
  });
});
