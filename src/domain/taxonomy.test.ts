import { describe, expect, it } from 'vitest';

import { NAMES } from './fixtures/names';
import { sampleData } from './sample';
import {
  addCategory,
  addTag,
  builtinCategories,
  canDeleteCategory,
  canHideCategory,
  categoryUsage,
  deleteTag,
  moveCategory,
  nextTagColor,
  parseName,
  reinsert,
  renameCategory,
  restoreTag,
  setCategoryHidden,
  tagUsage,
  taxonomy,
} from './taxonomy';
import type { CategoryId, ISODate, Tag, TagId } from './types';

const cid = (s: string) => s as CategoryId;
const tid = (s: string) => s as TagId;

describe('parseName', () => {
  const taken = [
    { id: 'a', name: 'Coffee Bean' },
    { id: 'b', name: '식비' },
  ];
  it('trims, collapses spaces and accepts a new name', () => {
    expect(parseName('  간식   거리 ', taken)).toEqual({ name: '간식 거리' });
  });
  it('rejects empty, too long and duplicate names, ignoring case and spaces', () => {
    expect(parseName('   ', taken)).toEqual({ error: 'empty' });
    expect(parseName('가'.repeat(21), taken)).toEqual({ error: 'tooLong' });
    expect(parseName('가'.repeat(20), taken)).toEqual({ name: '가'.repeat(20) });
    expect(parseName('coffeebean', taken)).toEqual({ error: 'duplicate' });
    expect(parseName(' 식 비 ', taken)).toEqual({ error: 'duplicate' });
  });
  it('lets a record keep its own name when renaming', () => {
    expect(parseName('coffee bean', taken, 'a')).toEqual({ name: 'coffee bean' });
  });
});

describe('category edits', () => {
  const base = builtinCategories(NAMES);

  it('appends a new category at the end of its kind and offers it for new entries', () => {
    const next = addCategory(base, { id: cid('c1'), kind: 'expense', name: '카페' });
    const tax = taxonomy(next, []);
    expect(tax.choosable('expense').at(-1)?.name).toBe('카페');
    expect(tax.choosable('income').map((c) => c.name)).toEqual(['월급', '부수입', '배당·이자', '기타 수입']);
  });

  it('renames in one place, so every entry pointing at it reads the new name', () => {
    const tax = taxonomy(renameCategory(base, cid('expense.food'), '밥값'), []);
    expect(tax.categoryName(cid('expense.food'))).toBe('밥값');
  });

  it('moves up and down within its kind and stops at the ends', () => {
    const up = moveCategory(base, cid('expense.housing'), -1);
    expect(
      taxonomy(up, [])
        .categories('expense')
        .slice(0, 2)
        .map((c) => c.id),
    ).toEqual(['expense.housing', 'expense.food']);
    expect(moveCategory(base, cid('expense.food'), -1)).toEqual(base);
    expect(moveCategory(base, cid('expense.other'), 1)).toEqual(base);
  });

  it('hides a category from new entries but keeps its name for old ones', () => {
    const hidden = setCategoryHidden(base, cid('expense.food'), true);
    const tax = taxonomy(hidden, []);
    expect(tax.choosable('expense').some((c) => c.id === 'expense.food')).toBe(false);
    expect(tax.categoryName(cid('expense.food'))).toBe('식비');
  });

  it('never hides the last choosable category of a kind', () => {
    let cats = base;
    for (const c of base.filter((x) => x.kind === 'income').slice(1)) cats = setCategoryHidden(cats, c.id, true);
    expect(canHideCategory(cats, cid('income.salary'))).toBe(false);
    expect(canHideCategory(cats, cid('expense.food'))).toBe(true);
  });

  it('deletes only an unused category of the user’s own', () => {
    const data = sampleData('2026-12-08' as ISODate, NAMES);
    const categories = addCategory(data.categories, { id: cid('c1'), kind: 'expense', name: '카페' });
    expect(canDeleteCategory({ ...data, categories }, cid('c1'))).toBe(true);
    expect(canDeleteCategory({ ...data, categories }, cid('expense.health'))).toBe(false);
    expect(categoryUsage(data, cid('expense.food'))).toBeGreaterThan(0);
    const withEntry = { ...data, categories, entries: [...data.entries, { ...data.entries[0], id: 'x', categoryId: cid('c1') }] };
    expect(canDeleteCategory(withEntry as typeof data & { categories: typeof categories }, cid('c1'))).toBe(false);
  });
});

describe('tags', () => {
  const data = sampleData('2026-12-08' as ISODate, NAMES);
  const commute = tid('sample-tag-commute');

  it('counts the entries a tag is on', () => {
    expect(tagUsage(data.entries, commute)).toBe(11);
  });

  it('deleting detaches it everywhere, and restoring puts it back on the same records', () => {
    const scope = {
      ...data,
      plans: data.plans.map((p, i) => (i === 0 ? { ...p, template: { ...p.template, tagIds: [commute] } } : p)),
      favorites: [
        { id: 'f', name: '버스', template: { kind: 'expense' as const, categoryId: cid('expense.transport'), tagIds: [commute] } },
      ],
      lastUsed: { ...data.lastUsed, expense: { ...data.lastUsed.expense, tagIds: [commute] } },
    };
    const { next, removed } = deleteTag(scope, commute);
    expect(next.tags.map((t) => t.id)).not.toContain(commute);
    expect(next.entries.some((e) => e.tagIds.includes(commute))).toBe(false);
    expect(next.plans[0].template.tagIds).toEqual([]);
    expect(next.favorites[0].template.tagIds).toEqual([]);
    expect(next.lastUsed.expense.tagIds).toEqual([]);
    expect(removed?.entryIds).toHaveLength(11);

    const back = restoreTag(next, removed!);
    expect(tagUsage(back.entries, commute)).toBe(11);
    expect(back.plans[0].template.tagIds).toEqual([commute]);
    expect(back.favorites[0].template.tagIds).toEqual([commute]);
    // Twice is the same as once.
    expect(restoreTag(back, removed!)).toEqual(back);
  });

  it('gives a new tag the least used color', () => {
    const tags: Tag[] = [
      { id: tid('a'), name: 'a', color: 'gray' },
      { id: tid('b'), name: 'b', color: 'red' },
    ];
    expect(nextTagColor(tags)).toBe('orange');
    expect(nextTagColor(addTag(tags, { id: tid('c'), name: 'c', color: 'orange' }))).toBe('amber');
  });

  it('lists tags by name', () => {
    expect(taxonomy([], data.tags).tags.map((t) => t.name)).toEqual(['데이트', '출퇴근']);
  });
});

describe('reinsert (undo of a delete)', () => {
  it('puts an item back where it was, once', () => {
    const list = [{ id: 'a' }, { id: 'c' }];
    expect(reinsert(list, { id: 'b' }, 1)).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    expect(reinsert([{ id: 'a' }, { id: 'b' }], { id: 'b' }, 1)).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(reinsert([], { id: 'x' }, 5)).toEqual([{ id: 'x' }]);
  });
});
