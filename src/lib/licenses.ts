// Open-source license list: shaped from installed packages by scripts/build-licenses.mjs,
// read back by the 오픈소스 라이선스 screen. Plain TypeScript with no imports, so Node can
// run it directly from the script (type stripping) and vitest can test it.

/** One installed package as the generator sees it. `license` and `repository` are package.json values, untrusted. */
export type RawPackage = {
  name: string;
  version: string;
  license?: unknown;
  licenses?: unknown;
  repository?: unknown;
  homepage?: unknown;
  /** Contents of its LICENSE/COPYING file, if it ships one. */
  licenseText: string | null;
};

/** [name, version, license id or null, index into `texts` or -1, link] */
export type LicenseTuple = [string, string, string | null, number, string];

export type LicenseAsset = {
  generatedAt: string;
  generator: string;
  source: string;
  columns: string[];
  /** License texts, each stored once and shared by every package that ships the same text. */
  texts: string[];
  packages: LicenseTuple[];
};

export type LicenseFlags = { missing: string[]; copyleft: string[] };

const COPYLEFT = /^(A?GPL|LGPL|MPL|EPL|EUPL|CDDL|OSL|CPAL|SSPL|CC-BY-SA|CC-BY-NC)/i;

/** The SPDX expression from package.json (`license`, or the legacy `licenses` array), or null. */
export function licenseId(pkg: Pick<RawPackage, 'license' | 'licenses'>): string | null {
  const { license, licenses } = pkg;
  if (typeof license === 'string' && license.trim()) return license.trim();
  if (license && typeof license === 'object' && typeof (license as { type?: unknown }).type === 'string') {
    return (license as { type: string }).type;
  }
  if (Array.isArray(licenses)) {
    const types = licenses
      .map((l) => (l && typeof l === 'object' ? (l as { type?: unknown }).type : null))
      .filter((t) => typeof t === 'string');
    if (types.length > 0) return types.length === 1 ? (types[0] as string) : `(${types.join(' OR ')})`;
  }
  return null;
}

/** True when any license in the expression is copyleft (GPL family, MPL, EPL, CC-BY-SA ...), even as one option of an OR. */
export function isCopyleft(id: string | null): boolean {
  if (!id) return false;
  return id
    .split(/[\s()]+/)
    .filter((t) => t && !/^(AND|OR|WITH)$/i.test(t))
    .some((t) => COPYLEFT.test(t));
}

/** "UNLICENSED" and "SEE LICENSE IN <file>" name no open-source license. */
const namesNoLicense = (id: string | null) => !id || /^UNLICENSED$/i.test(id) || /^SEE LICEN[CS]E IN/i.test(id);

/** A browsable https link: the repository (monorepo folder included), else the homepage, else the npm page. */
export function packageUrl(pkg: Pick<RawPackage, 'name' | 'repository' | 'homepage'>): string {
  const repo = pkg.repository;
  const raw = typeof repo === 'string' ? repo : repo && typeof repo === 'object' ? (repo as { url?: unknown }).url : null;
  const dir = repo && typeof repo === 'object' ? (repo as { directory?: unknown }).directory : null;
  const base = typeof raw === 'string' ? normalizeRepo(raw) : null;
  if (base) return typeof dir === 'string' && dir ? `${base}/tree/HEAD/${dir.replace(/^\/+/, '')}` : base;
  if (typeof pkg.homepage === 'string' && /^https?:\/\//.test(pkg.homepage)) return pkg.homepage.replace(/^http:/, 'https:');
  return `https://www.npmjs.com/package/${pkg.name}`;
}

function normalizeRepo(raw: string): string | null {
  const s = raw.trim();
  const short = /^(github:|gitlab:|bitbucket:)?([\w.-]+)\/([\w.-]+)$/.exec(s);
  if (short) {
    const host = short[1] === 'gitlab:' ? 'gitlab.com' : short[1] === 'bitbucket:' ? 'bitbucket.org' : 'github.com';
    return `https://${host}/${short[2]}/${short[3].replace(/\.git$/, '')}`;
  }
  const url = s
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@/, 'https://')
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/^http:\/\//, 'https://')
    .replace(/\.git$/, '')
    .replace(/#.*$/, '');
  return /^https:\/\/[^\s]+$/.test(url) ? url : null;
}

const cleanText = (t: string | null) => (t ? t.replace(/\r\n?/g, '\n').trim() : '');

/**
 * Sorted, deduplicated packages and texts, plus what a maintainer must look at: packages with
 * no license at all and packages under a copyleft license (alone or as one option).
 */
export function buildLicenseAsset(
  packages: readonly RawPackage[],
  meta: { generatedAt: string; generator: string; source: string },
): { asset: LicenseAsset; flags: LicenseFlags } {
  const seen = new Set<string>();
  const unique = [...packages]
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : a.version > b.version ? 1 : 0))
    .filter((p) => {
      const key = `${p.name}@${p.version}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const texts: string[] = [];
  const textIndex = new Map<string, number>();
  const flags: LicenseFlags = { missing: [], copyleft: [] };
  const rows = unique.map((p): LicenseTuple => {
    const id = licenseId(p);
    const text = cleanText(p.licenseText);
    let index = -1;
    if (text) {
      index = textIndex.get(text) ?? texts.length;
      if (index === texts.length) {
        texts.push(text);
        textIndex.set(text, index);
      }
    }
    const label = `${p.name}@${p.version}`;
    if (namesNoLicense(id) && !text) flags.missing.push(`${label} (${id ?? 'no license field'}, no license file)`);
    else if (namesNoLicense(id)) flags.missing.push(`${label} (${id ?? 'no license field'}, license file only)`);
    if (isCopyleft(id)) flags.copyleft.push(`${label} (${id})`);
    return [p.name, p.version, id, index, packageUrl(p)];
  });
  return {
    asset: { ...meta, columns: ['name', 'version', 'license (SPDX)', 'text index (-1 = none)', 'url'], texts, packages: rows },
    flags,
  };
}

// ---- reading the asset back (the app) ----

export type LicenseRow = { key: string; name: string; version: string; license: string | null; text: string | null; url: string };
export type LicenseList = { generatedAt: string; rows: LicenseRow[]; byLicense: { license: string | null; count: number }[] };

const isStr = (x: unknown): x is string => typeof x === 'string';

/** Validates the bundled asset; a malformed row is skipped rather than trusted. */
export function readLicenseAsset(json: unknown): LicenseList {
  const a = json && typeof json === 'object' ? (json as Partial<LicenseAsset>) : {};
  const texts = Array.isArray(a.texts) ? a.texts : [];
  const rows: LicenseRow[] = [];
  for (const r of Array.isArray(a.packages) ? a.packages : []) {
    if (!Array.isArray(r)) continue;
    const [name, version, license, index, url] = r as unknown[];
    if (!isStr(name) || !isStr(version) || !(license === null || isStr(license)) || typeof index !== 'number' || !isStr(url)) continue;
    if (!/^https:\/\//.test(url)) continue;
    const text = index >= 0 && isStr(texts[index]) ? texts[index] : null;
    rows.push({ key: `${name}@${version}`, name, version, license, text, url });
  }
  const counts = new Map<string | null, number>();
  for (const r of rows) counts.set(r.license, (counts.get(r.license) ?? 0) + 1);
  const byLicense = [...counts].map(([license, count]) => ({ license, count })).sort((x, y) => y.count - x.count);
  return { generatedAt: isStr(a.generatedAt) ? a.generatedAt : '', rows, byLicense };
}
