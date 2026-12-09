// Local instrument search: Korean names, 초성, codes and tickers, ignoring case,
// spaces and punctuation. Pure, so it is unit-tested directly.

import type { Instrument } from '@/domain/types';

export type Searchable = {
  instrument: Instrument;
  /** Six-character KRX code, for code-prefix search. */
  code?: string;
  /** Display name first, then aliases. */
  names: readonly string[];
  /** Lower ranks first among equally good matches (market cap order, curated order). */
  rank: number;
};

type Indexed = Searchable & { symbolKey: string; keys: string[]; initials: string[]; shortest: number };

export type SearchIndex = readonly Indexed[];

const CHOSEONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const JAMO_RE = /[ㄱ-ㅎ]/;

/**
 * Case-, spacing- and punctuation-insensitive form: "TIGER 미국S&P 500" → "tiger미국sp500".
 * NFC, not NFKC: NFKC would turn the consonants of a 초성 query into conjoining jamo.
 */
export function searchKey(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s&.\-_/()·,'’]/g, '');
}

/** Each Hangul syllable replaced by its initial consonant: "삼성전자" → "ㅅㅅㅈㅈ". Other characters stay. */
export function initials(s: string): string {
  let out = '';
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    out += code >= HANGUL_FIRST && code <= HANGUL_LAST ? CHOSEONG[Math.floor((code - HANGUL_FIRST) / 588)] : ch;
  }
  return out;
}

export function buildIndex(items: readonly Searchable[]): SearchIndex {
  return items.map((item) => {
    const keys = item.names.map(searchKey).filter(Boolean);
    return {
      ...item,
      symbolKey: searchKey(item.instrument.symbol),
      keys,
      initials: keys.map(initials),
      shortest: Math.min(...keys.map((k) => k.length)),
    };
  });
}

/**
 * 0 exact code/symbol/name, 1 prefix, 2 contained, then by initials: 3 exact, 4 prefix, 5 contained.
 * A query with bare consonants ("ㅅㅅㅈ", or "삼성ㅈ" mid-typing) is compared by initials.
 */
function tier(item: Indexed, q: string, qInitials: string | null): number | null {
  if (item.code === q || item.symbolKey === q || item.keys.includes(q)) return 0;
  if ((item.code?.startsWith(q) ?? false) || item.symbolKey.startsWith(q) || item.keys.some((k) => k.startsWith(q))) return 1;
  if (item.keys.some((k) => k.includes(q))) return 2;
  if (qInitials) {
    if (item.initials.includes(qInitials)) return 3;
    if (item.initials.some((k) => k.startsWith(qInitials))) return 4;
    if (item.initials.some((k) => k.includes(qInitials))) return 5;
  }
  return null;
}

/** Best matches first: by tier, then rank, then the shorter name. */
export function matchIndex(index: SearchIndex, query: string, limit = 30): Instrument[] {
  const q = searchKey(query);
  if (!q) return [];
  const qInitials = JAMO_RE.test(q) ? initials(q) : null;
  const hits: { item: Indexed; tier: number }[] = [];
  for (const item of index) {
    const t = tier(item, q, qInitials);
    if (t !== null) hits.push({ item, tier: t });
  }
  hits.sort((a, b) => a.tier - b.tier || a.item.rank - b.item.rank || a.item.shortest - b.item.shortest);
  return hits.slice(0, limit).map((h) => h.item.instrument);
}
