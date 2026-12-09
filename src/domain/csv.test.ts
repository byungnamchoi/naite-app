import { describe, expect, it } from 'vitest';

import { csvCell, entriesBetween, holdingsCsv, ledgerCsv, neutralize, toCsv } from './csv';
import { NAMES } from './fixtures/names';
import { holdings, valuation } from './portfolio';
import { sampleData } from './sample';
import { taxonomy } from './taxonomy';
import type { Entry, ISODate, TagId } from './types';

const WORDS = {
  header: ['날짜', '종류', '분류', '태그', '메모', '금액(원)', '종목 코드', '종목 이름', '매수/매도', '수량', '단가', '통화', '환율'],
  kind: { income: '수입', expense: '지출', trade: '투자' },
  side: { buy: '매수', sell: '매도' },
} as const;

/** RFC 4180 reader, enough to check what a spreadsheet would see. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\r' && text[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else cell += c;
  }
  return rows;
}

describe('cells', () => {
  it('quotes commas, quotes and line breaks (RFC 4180)', () => {
    expect(csvCell('점심, 커피')).toBe('"점심, 커피"');
    expect(csvCell('그가 "좋다"고')).toBe('"그가 ""좋다""고"');
    expect(csvCell('두 줄\n메모')).toBe('"두 줄\n메모"');
    expect(csvCell('평범한 메모')).toBe('평범한 메모');
    expect(csvCell(1234567)).toBe('1234567');
    expect(csvCell(0.0001)).toBe('0.0001');
    expect(csvCell(null)).toBe('');
  });

  it('neutralizes text a spreadsheet would run as a formula', () => {
    for (const s of ['=SUM(A1:A9)', '+82 10', '-5 할인', '@cmd', '\tx', '\rx']) expect(neutralize(s)).toBe(`'${s}`);
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe('"\'=HYPERLINK(""http://x"",""y"")"');
    expect(neutralize('1=1')).toBe('1=1');
    // Numbers are numbers, even negative ones.
    expect(csvCell(-12000)).toBe('-12000');
  });

  it('starts with a BOM and ends every line with CRLF', () => {
    const text = toCsv([
      ['a', 'b'],
      [1, 2],
    ]);
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toBe('﻿a,b\r\n1,2\r\n');
  });
});

describe('ledger and holdings files', () => {
  const data = sampleData('2026-12-09' as ISODate, NAMES);
  const tax = taxonomy(data.categories, data.tags);
  const memo: Entry = {
    id: 'm',
    kind: 'expense',
    date: '2026-12-08' as ISODate,
    amountKRW: 4500,
    categoryId: data.categories.find((c) => c.kind === 'expense')!.id,
    tagIds: [data.tags[0].id as TagId],
    memo: '=1+2 커피, "라떼"',
  };
  const entries = [...data.entries, memo];

  it('has the header row, one row per entry, ISO dates and plain numbers', () => {
    const rows = parseCsv(
      ledgerCsv(entriesBetween(entries, null, null), { taxonomy: tax, instruments: data.instruments, words: WORDS }).slice(1),
    );
    expect(rows[0]).toEqual([...WORDS.header]);
    expect(rows).toHaveLength(entries.length + 1);
    expect(rows.slice(1).every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && r.length === 13)).toBe(true);
    const m = rows.find((r) => r[4].includes('라떼'))!;
    expect(m).toEqual(['2026-12-08', '지출', m[2], data.tags[0].name, '\'=1+2 커피, "라떼"', '4500', '', '', '', '', '', '', '']);
    const trade = rows.find((r) => r[1] === '투자')!;
    expect(trade[5]).toMatch(/^\d+$/);
    expect(trade[6]).not.toBe('');
    expect(['매수', '매도']).toContain(trade[8]);
  });

  it('filters by an inclusive range, oldest first', () => {
    const inRange = entriesBetween(entries, '2026-12-01' as ISODate, '2026-12-08' as ISODate);
    expect(inRange.length).toBeGreaterThan(0);
    expect(inRange.every((e) => e.date >= '2026-12-01' && e.date <= '2026-12-08')).toBe(true);
    expect(inRange.map((e) => e.date)).toEqual([...inRange.map((e) => e.date)].sort());
    expect(inRange.at(-1)!.id).toBe('m');
  });

  it('holdings: one row per open position, whole won and two-decimal returns', () => {
    const v = valuation(holdings(data.entries), data.quotes, data.quotes['KRW=X']?.price ?? null);
    const rows = parseCsv(
      holdingsCsv(v.positions, {
        instruments: data.instruments,
        words: {
          header: Array.from({ length: 13 }, (_, i) => `h${i}`),
          market: { KRW: '국내', USD: '해외' },
          source: { live: '최근 시세', manual: '직접 입력', cost: '평균 단가' },
        },
      }).slice(1),
    );
    expect(rows).toHaveLength(v.positions.length + 1);
    for (const [i, p] of v.positions.entries()) {
      const r = rows[i + 1];
      expect(r[0]).toBe(p.symbol);
      expect(Number(r[9])).toBe(Math.round(p.valueKRW));
      expect(r[12]).toMatch(/^-?\d+(\.\d{1,2})?$/);
      expect(r[4]).toMatch(/^\d+(\.\d{1,8})?$/);
    }
  });
});
