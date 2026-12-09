import { describe, expect, it } from 'vitest';

import { memoSuggestions } from './suggest';
import type { CategoryId, Entry, ISODate, TagId } from './types';

const e = (id: string, date: string, memo: string, amountKRW: number, kind: 'income' | 'expense' = 'expense'): Entry => ({
  id,
  kind,
  date: date as ISODate,
  amountKRW,
  memo,
  categoryId: (kind === 'income' ? 'income.side' : 'expense.food') as CategoryId,
  tagIds: id === 'new' ? ['t' as TagId] : [],
});

const entries: Entry[] = [
  e('old', '2026-11-01', '김밥천국', 4_000),
  e('new', '2026-12-01', '김밥천국', 4_500),
  e('x', '2026-12-02', '천국의 계단 카페', 6_000),
  e('y', '2026-12-03', '편의점 김밥', 2_000),
  e('i', '2026-12-04', '김밥 장사', 90_000, 'income'),
];

describe('memoSuggestions', () => {
  it('returns each memo once, tied to its most recent entry', () => {
    const s = memoSuggestions(entries, 'expense', '김밥천국');
    expect(s).toHaveLength(1);
    expect(s[0].entry.id).toBe('new');
    expect(s[0].entry.amountKRW).toBe(4_500);
    expect(s[0].entry.tagIds).toEqual(['t']);
  });

  it('puts memos that start with the query first, then the newest', () => {
    expect(memoSuggestions(entries, 'expense', '김밥').map((x) => x.memo)).toEqual(['김밥천국', '편의점 김밥']);
    expect(memoSuggestions(entries, 'expense', '천국').map((x) => x.memo)).toEqual(['천국의 계단 카페', '김밥천국']);
  });

  it('only suggests memos of the same kind, and nothing for an empty query', () => {
    expect(memoSuggestions(entries, 'income', '김밥').map((x) => x.memo)).toEqual(['김밥 장사']);
    expect(memoSuggestions(entries, 'expense', '  ')).toEqual([]);
  });

  it('ignores spaces and case', () => {
    expect(memoSuggestions(entries, 'expense', '김밥 천국')).toHaveLength(1);
  });
});
