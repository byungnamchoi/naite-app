// Which instruments a trade or plan form offers first, and which one it starts on.

import type { Entry, Instrument } from './types';

/**
 * The user's instruments as quick choices: the ones traded, most recent trade first (by date,
 * then by the order the trades were recorded), then the ones never traded, newest added first
 * (the record keeps insertion order). Instruments no longer in the list are left out.
 */
export function quickChoices(instruments: Readonly<Record<string, Instrument>>, entries: readonly Entry[]): Instrument[] {
  const lastTrade = new Map<string, { date: string; index: number }>();
  entries.forEach((e, index) => {
    if (e.kind !== 'trade' || !instruments[e.symbol]) return;
    const seen = lastTrade.get(e.symbol);
    if (!seen || e.date > seen.date || (e.date === seen.date && index > seen.index)) lastTrade.set(e.symbol, { date: e.date, index });
  });
  const traded = [...lastTrade.entries()]
    .sort(([, a], [, b]) => (a.date === b.date ? b.index - a.index : a.date < b.date ? 1 : -1))
    .map(([symbol]) => instruments[symbol]);
  const untraded = Object.values(instruments)
    .filter((i) => !lastTrade.has(i.symbol))
    .reverse();
  return [...traded, ...untraded];
}

/**
 * The instrument a new trade starts on: the one asked for (e.g. from a holding's 매매 기록) when
 * it exists, else the last one traded, else the newest added. null when there are none.
 */
export function defaultInstrument(
  instruments: Readonly<Record<string, Instrument>>,
  entries: readonly Entry[],
  requested?: string | null,
): string | null {
  if (requested && instruments[requested]) return requested;
  return quickChoices(instruments, entries)[0]?.symbol ?? null;
}
