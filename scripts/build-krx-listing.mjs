#!/usr/bin/env node
// Regenerates assets/data/krx-listing.json: every KOSPI/KOSDAQ stock and every
// Korean-listed ETF, with its Korean name, for offline symbol search.
//
//   node scripts/build-krx-listing.mjs
//
// Sources (public, no login; both answered on 2026-12-08):
//   1. Korea Investment & Securities master files, the ones its Open API docs
//      point to. Short code, Korean short name, security group and market cap.
//        https://new.real.download.dws.co.kr/common/master/kospi_code.mst.zip
//        https://new.real.download.dws.co.kr/common/master/kosdaq_code.mst.zip
//   2. KRX KIND listed-company list (optional). Official company names become
//      search aliases when they differ from the short name (현대차 ↔ 현대자동차).
//        https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13
//
// Not used: the KRX data portal (data.krx.co.kr) answers "LOGOUT" without a
// login session, and the English KIND site returns 404, so no public source
// gave English names. Latin queries for Korean stocks use the remote search.
//
// Items are sorted by market cap, largest first; search uses that order to rank ties.

import { writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const OUT = new URL('../assets/data/krx-listing.json', import.meta.url);
const MASTER = 'https://new.real.download.dws.co.kr/common/master';
const KIND = 'https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13';

// Fixed-width tail after the name, per file (the KIS samples count the newline too).
const MARKETS = [
  { file: 'kospi_code.mst', market: 'KS', tail: 227 },
  { file: 'kosdaq_code.mst', market: 'KQ', tail: 221 },
];
// Security groups kept: shares, REITs, infrastructure/investment companies, DRs, foreign shares → stock; ETFs → etf.
const GROUPS = { ST: 'stock', RT: 'stock', IF: 'stock', MF: 'stock', DR: 'stock', FS: 'stock', EF: 'etf', FE: 'etf' };
const CODE_RE = /^[0-9][0-9A-Z]{5}$/;

const decoder = new TextDecoder('euc-kr');

async function download(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'naite-listing-builder' } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** The one file inside a zip, read through the central directory. */
function unzipSingle(zip) {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('not a zip');
  const cd = zip.readUInt32LE(eocd + 16);
  if (zip.readUInt32LE(cd) !== 0x02014b50) throw new Error('bad central directory');
  const method = zip.readUInt16LE(cd + 10);
  const size = zip.readUInt32LE(cd + 20);
  const local = zip.readUInt32LE(cd + 42);
  const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
  const data = zip.subarray(start, start + size);
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`zip method ${method}`);
}

function parseMaster(text, { market, tail }) {
  const rows = [];
  let lines = 0;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.length <= 21 + tail) continue;
    lines++;
    const code = line.slice(0, 9).trim();
    const name = line.slice(21, line.length - tail).trim();
    const rest = line.slice(line.length - tail);
    const kind = GROUPS[rest.slice(0, 2)];
    const capText = rest.slice(-15, -6).trim();
    if (!kind || !CODE_RE.test(code) || !name) continue;
    if (!/^\d+$/.test(capText)) throw new Error(`${market}: unexpected layout at ${code} (market cap "${capText}")`);
    rows.push({ code, name, market, kind, cap: Number(capText) });
  }
  // A layout change shows up as most rows failing the group check.
  if (rows.length < lines * 0.5) throw new Error(`${market}: only ${rows.length} of ${lines} rows parsed; has the file layout changed?`);
  return rows;
}

/** code → official company name, from the KIND HTML table. Optional: failures only cost aliases. */
async function kindNames() {
  try {
    const html = decoder.decode(await download(KIND));
    const rows = [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) =>
      [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').trim()),
    );
    const header = rows.find((r) => r.includes('회사명') && r.includes('종목코드'));
    if (!header) throw new Error('no header row');
    const [nameAt, codeAt] = [header.indexOf('회사명'), header.indexOf('종목코드')];
    const names = new Map();
    for (const r of rows) if (CODE_RE.test(r[codeAt] ?? '')) names.set(r[codeAt], r[nameAt]);
    return names;
  } catch (e) {
    console.warn(`KIND aliases skipped: ${e.message}`);
    return new Map();
  }
}

const key = (s) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s&.\-_/()·,']/g, '');

const rows = [];
for (const m of MARKETS) {
  const text = decoder.decode(unzipSingle(await download(`${MASTER}/${m.file}.zip`)));
  rows.push(...parseMaster(text, m));
}
const official = await kindNames();

const seen = new Set();
const items = rows
  .sort((a, b) => b.cap - a.cap || a.code.localeCompare(b.code))
  .filter((r) => !seen.has(r.code) && seen.add(r.code))
  .map((r) => {
    const alias = official.get(r.code);
    return alias && key(alias) !== key(r.name) ? [r.code, r.name, r.market, r.kind, alias] : [r.code, r.name, r.market, r.kind];
  });

const count = (pred) => items.filter(pred).length;
const listing = {
  source:
    'Korea Investment & Securities master files (kospi_code.mst, kosdaq_code.mst; new.real.download.dws.co.kr) for codes, names, groups and market cap; KRX KIND corpList for official-name aliases',
  generatedAt: new Date().toISOString().slice(0, 10),
  generator: 'scripts/build-krx-listing.mjs',
  columns: ['code', 'name', 'market (KS=KOSPI, KQ=KOSDAQ)', 'kind', 'alias?'],
  counts: {
    total: items.length,
    kospiStocks: count((i) => i[2] === 'KS' && i[3] === 'stock'),
    kosdaqStocks: count((i) => i[2] === 'KQ' && i[3] === 'stock'),
    etfs: count((i) => i[3] === 'etf'),
    aliases: count((i) => i.length > 4),
  },
  items,
};

writeFileSync(OUT, `${JSON.stringify(listing).replace(/\],\[/g, '],\n[')}\n`);
console.log(`wrote ${OUT.pathname}`, listing.counts);
