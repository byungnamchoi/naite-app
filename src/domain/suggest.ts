// Memo autocomplete: past memos that match what is being typed, each tied to
// the most recent entry that used it so choosing one can fill the rest.

import type { CashEntry, CategoryKind, Entry } from './types';

export type MemoSuggestion = { memo: string; entry: CashEntry };

const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

/**
 * Up to `limit` distinct memos of entries of `kind` containing `query`, memos that
 * start with it first, then the most recently dated. Nothing for an empty query.
 */
export function memoSuggestions(entries: readonly Entry[], kind: CategoryKind, query: string, limit = 5): MemoSuggestion[] {
  const q = fold(query);
  if (!q) return [];
  const latest = new Map<string, CashEntry>();
  for (const e of entries) {
    if (e.kind !== kind || !e.memo) continue;
    const key = fold(e.memo);
    if (!key.includes(q)) continue;
    const seen = latest.get(key);
    // Later in the array wins a tie: it was added later.
    if (!seen || e.date >= seen.date) latest.set(key, e);
  }
  return [...latest]
    .sort(([ka, a], [kb, b]) => Number(kb.startsWith(q)) - Number(ka.startsWith(q)) || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit)
    .map(([, entry]) => ({ memo: entry.memo ?? '', entry }));
}
