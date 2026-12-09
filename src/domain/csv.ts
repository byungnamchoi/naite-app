// CSV for spreadsheets (RFC 4180): UTF-8 with a byte order mark and CRLF line ends, so Excel
// opens Korean text as Korean. Text cells that a spreadsheet would run as a formula are
// neutralized. Dates are ISO and numbers are plain (no thousands separators, no units).
// Column titles and words come from the caller; src/domain holds no copy.

import { tradeAmountKRW } from './portfolio';
import type { Position } from './portfolio';
import type { Taxonomy } from './taxonomy';
import type { Entry, EntryKind, Instrument, ISODate, TradeSide } from './types';

export const CSV_BOM = '﻿';
const CRLF = '\r\n';

export type Cell = string | number | null;

/**
 * A text cell that starts with = + - @, a tab or a carriage return would be read as a formula
 * (CSV injection); a leading apostrophe makes the spreadsheet show it as text.
 */
export const neutralize = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

/** One cell: numbers as they are, text neutralized and quoted when it holds , " CR or LF. */
export function csvCell(v: Cell): string {
  if (v === null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const s = neutralize(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4;
/** Sums of fractional shares carry float noise (5.823099999999999); 8 places is finer than any broker. */
const roundQty = (n: number) => Math.round(n * 1e8) / 1e8;

export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return CSV_BOM + rows.map((r) => r.map(csvCell).join(',')).join(CRLF) + CRLF;
}

/** Entries within an inclusive date range (either end open), oldest first; same-day keeps ledger order. */
export function entriesBetween(entries: readonly Entry[], from: ISODate | null, to: ISODate | null): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => (from === null || e.date >= from) && (to === null || e.date <= to))
    .sort((a, b) => (a.e.date < b.e.date ? -1 : a.e.date > b.e.date ? 1 : a.i - b.i))
    .map(({ e }) => e);
}

export type LedgerCsvWords = {
  /** 13 titles: date, kind, category, tags, memo, amount KRW, symbol, name, side, quantity, price, currency, FX. */
  header: readonly string[];
  kind: Record<EntryKind, string>;
  side: Record<TradeSide, string>;
};

/** One row per entry. Trades leave category empty and fill the trade columns; amounts are whole won. */
export function ledgerCsv(
  entries: readonly Entry[],
  ctx: { taxonomy: Taxonomy; instruments: Record<string, Instrument>; words: LedgerCsvWords },
): string {
  const { taxonomy, instruments, words } = ctx;
  const rows: Cell[][] = entries.map((e) => {
    const tags = taxonomy
      .tagsOf(e.tagIds)
      .map((t) => t.name)
      .join(', ');
    const common = [e.date, words.kind[e.kind]];
    if (e.kind === 'trade')
      return [
        ...common,
        null,
        tags,
        e.memo ?? null,
        Math.round(tradeAmountKRW(e)),
        e.symbol,
        instruments[e.symbol]?.name ?? null,
        words.side[e.side],
        roundQty(e.quantity),
        e.price,
        e.currency,
        e.fxRate,
      ];
    return [...common, taxonomy.categoryName(e.categoryId), tags, e.memo ?? null, e.amountKRW, null, null, null, null, null, null, null];
  });
  return toCsv([words.header, ...rows]);
}

export type HoldingsCsvWords = {
  /** 13 titles: symbol, name, market, currency, quantity, avg cost, price, price source, price time, value KRW, cost KRW, P/L KRW, return %. */
  header: readonly string[];
  market: Record<'KRW' | 'USD', string>;
  /** Where the price came from: a quote, typed by hand, or none (valued at cost). */
  source: { live: string; manual: string; cost: string };
};

/** Open positions at the latest known prices. */
export function holdingsCsv(
  positions: readonly Position[],
  ctx: { instruments: Record<string, Instrument>; words: HoldingsCsvWords },
): string {
  const { instruments, words } = ctx;
  const rows: Cell[][] = positions.map((p) => [
    p.symbol,
    instruments[p.symbol]?.name ?? null,
    words.market[p.currency],
    p.currency,
    roundQty(p.quantity),
    round4(p.avgCostNative),
    p.priceNative,
    p.quote ? words.source[p.quote.source] : words.source.cost,
    p.quote?.asOf ?? null,
    Math.round(p.valueKRW),
    Math.round(p.costKRW),
    Math.round(p.unrealizedKRW),
    Math.round(p.returnPct * 100) / 100,
  ]);
  return toCsv([words.header, ...rows]);
}
