// Categories, tags and favorites: the user's own labels for entries.
// The one module that owns their lookup, naming rules and edits. Screens read
// labels through `taxonomy()`; the store applies the edit functions below.

import { BUILTIN_CATEGORY_KEYS, CATEGORY_KINDS, TAG_COLOR_KEYS } from './categories';
import type {
  BuiltinCategoryId,
  Category,
  CategoryId,
  CategoryKind,
  Entry,
  Favorite,
  LastUsed,
  LedgerData,
  Tag,
  TagColor,
  TagId,
} from './types';
import { DEFAULT_SETTINGS } from './types';

/** Default names of the built-in categories, injected from src/strings (the domain holds no copy). */
export type CategoryNames = Record<BuiltinCategoryId, string>;

export const builtinId = <K extends CategoryKind>(kind: K, key: (typeof BUILTIN_CATEGORY_KEYS)[K][number]) =>
  `${kind}.${key}` as CategoryId;

/** `<kind>.other`: where a reference to a category that no longer exists lands. */
export const fallbackCategoryId = (kind: CategoryKind) => `${kind}.other` as CategoryId;

export function builtinCategories(names: CategoryNames): Category[] {
  return CATEGORY_KINDS.flatMap((kind) =>
    BUILTIN_CATEGORY_KEYS[kind].map((key, order) => {
      const id = `${kind}.${key}` as BuiltinCategoryId;
      return { id: id as string as CategoryId, kind, name: names[id], order, builtin: true, hidden: false };
    }),
  );
}

export function defaultLastUsed(): LastUsed {
  return {
    kind: 'expense',
    income: { categoryId: builtinId('income', 'salary'), tagIds: [] },
    expense: { categoryId: builtinId('expense', 'food'), tagIds: [] },
    trade: { tagIds: [] },
  };
}

/** What the next new entry starts with after `e` is saved. Plan records are not a choice the user made, so they are skipped. */
export function rememberUsed(lu: LastUsed, e: Entry): LastUsed {
  if (e.plan) return lu;
  return e.kind === 'trade'
    ? { ...lu, kind: 'trade', trade: { tagIds: [...e.tagIds] } }
    : { ...lu, kind: e.kind, [e.kind]: { categoryId: e.categoryId, tagIds: [...e.tagIds] } };
}

export function emptyLedgerData(names: CategoryNames): LedgerData {
  return {
    entries: [],
    plans: [],
    instruments: {},
    quotes: {},
    fx: null,
    settings: DEFAULT_SETTINGS,
    categories: builtinCategories(names),
    tags: [],
    favorites: [],
    lastUsed: defaultLastUsed(),
  };
}

// ---- names ----

export const NAME_MAX = 20;

/** What gets stored: NFC, control characters removed, whitespace runs collapsed, trimmed. */
export const normalizeName = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Comparison key: "Coffee Bean" and "coffeebean" are the same name. */
export const nameKey = (s: string) => normalizeName(s).replace(/ /g, '').toLowerCase();

export type NameError = 'empty' | 'tooLong' | 'duplicate';

/**
 * The form boundary for every name (category, tag, favorite): trimmed, non-empty,
 * at most NAME_MAX characters, unique among `taken` except the record being renamed.
 */
export function parseName(
  input: string,
  taken: readonly { id: string; name: string }[],
  exceptId?: string,
): { name: string } | { error: NameError } {
  const name = normalizeName(input);
  if (name.length === 0) return { error: 'empty' };
  if ([...name].length > NAME_MAX) return { error: 'tooLong' };
  const key = nameKey(name);
  if (taken.some((t) => t.id !== exceptId && nameKey(t.name) === key)) return { error: 'duplicate' };
  return { name };
}

// ---- lookup ----

export type Taxonomy = {
  category: (id: CategoryId) => Category | undefined;
  /** The category's name; hidden categories keep theirs. */
  categoryName: (id: CategoryId) => string;
  /** Every category of a kind in display order, hidden ones included. */
  categories: (kind: CategoryKind) => Category[];
  /** What new entries may use: display order, hidden ones left out. */
  choosable: (kind: CategoryKind) => Category[];
  tag: (id: TagId) => Tag | undefined;
  /** Existing tags among `ids`, in the order of `tags` (alphabetical by name, see sortTags). */
  tagsOf: (ids: readonly TagId[]) => Tag[];
  tags: Tag[];
};

const byOrder = (a: Category, b: Category) => a.order - b.order;

export function taxonomy(categories: readonly Category[], tags: readonly Tag[]): Taxonomy {
  const cat = new Map(categories.map((c) => [c.id, c]));
  const byKind = Object.fromEntries(CATEGORY_KINDS.map((k) => [k, categories.filter((c) => c.kind === k).sort(byOrder)])) as Record<
    CategoryKind,
    Category[]
  >;
  const sortedTags = sortTags(tags);
  const tag = new Map(sortedTags.map((t) => [t.id, t]));
  return {
    category: (id) => cat.get(id),
    categoryName: (id) => cat.get(id)?.name ?? '',
    categories: (kind) => byKind[kind],
    choosable: (kind) => byKind[kind].filter((c) => !c.hidden),
    tag: (id) => tag.get(id),
    tagsOf: (ids) => sortedTags.filter((t) => ids.includes(t.id)),
    tags: sortedTags,
  };
}

export const sortTags = (tags: readonly Tag[]) => [...tags].sort((a, b) => a.name.localeCompare(b.name, 'ko'));

// ---- category edits (pure; the caller validated the name with parseName) ----

export function addCategory(categories: readonly Category[], c: { id: CategoryId; kind: CategoryKind; name: string }): Category[] {
  const order = Math.max(-1, ...categories.filter((x) => x.kind === c.kind).map((x) => x.order)) + 1;
  return [...categories, { ...c, order, builtin: false, hidden: false }];
}

export const renameCategory = (categories: readonly Category[], id: CategoryId, name: string) =>
  categories.map((c) => (c.id === id ? { ...c, name } : c));

/** Moves a category one place up (-1) or down (+1) within its kind. Orders are renumbered 0..n-1. */
export function moveCategory(categories: readonly Category[], id: CategoryId, delta: -1 | 1): Category[] {
  const target = categories.find((c) => c.id === id);
  if (!target) return [...categories];
  const list = categories.filter((c) => c.kind === target.kind).sort(byOrder);
  const from = list.indexOf(target);
  const to = from + delta;
  if (to < 0 || to >= list.length) return [...categories];
  [list[from], list[to]] = [list[to], list[from]];
  const order = new Map(list.map((c, i) => [c.id, i]));
  return categories.map((c) => (order.has(c.id) ? { ...c, order: order.get(c.id)! } : c));
}

/** The last choosable category of a kind cannot be hidden: the entry form always needs one. */
export function canHideCategory(categories: readonly Category[], id: CategoryId): boolean {
  const c = categories.find((x) => x.id === id);
  return !!c && !c.hidden && categories.filter((x) => x.kind === c.kind && !x.hidden).length > 1;
}

export const setCategoryHidden = (categories: readonly Category[], id: CategoryId, hidden: boolean) =>
  categories.map((c) => (c.id === id ? { ...c, hidden } : c));

type Refs = Pick<LedgerData, 'entries' | 'plans' | 'favorites'>;

/** Entries, plans and favorites that point at a category. */
export function categoryUsage(data: Refs, id: CategoryId): number {
  const entries = data.entries.filter((e) => e.kind !== 'trade' && e.categoryId === id).length;
  const plans = data.plans.filter((p) => p.template.kind !== 'invest' && p.template.categoryId === id).length;
  const favorites = data.favorites.filter((f) => f.template.categoryId === id).length;
  return entries + plans + favorites;
}

/** Built-in and in-use categories can only be hidden; an unused one of the user's own can go. */
export function canDeleteCategory(data: Refs & { categories: readonly Category[] }, id: CategoryId): boolean {
  const c = data.categories.find((x) => x.id === id);
  return !!c && !c.builtin && categoryUsage(data, id) === 0;
}

export const deleteCategory = (categories: readonly Category[], id: CategoryId) => categories.filter((c) => c.id !== id);

// ---- tag edits ----

export const addTag = (tags: readonly Tag[], tag: Tag): Tag[] => [...tags, tag];

export const updateTag = (tags: readonly Tag[], id: TagId, patch: Partial<Omit<Tag, 'id'>>) =>
  tags.map((t) => (t.id === id ? { ...t, ...patch } : t));

/** The palette color used least so far, so new tags look different from each other. */
export function nextTagColor(tags: readonly Tag[]): TagColor {
  const used = (c: TagColor) => tags.filter((t) => t.color === c).length;
  return [...TAG_COLOR_KEYS].sort((a, b) => used(a) - used(b))[0];
}

export const tagUsage = (entries: readonly Entry[], id: TagId) => entries.filter((e) => e.tagIds.includes(id)).length;

type TagScope = Pick<LedgerData, 'tags' | 'entries' | 'plans' | 'favorites' | 'lastUsed'>;

/** Everything a tag deletion changed, so it can be undone. */
export type RemovedTag = { tag: Tag; entryIds: string[]; planIds: string[]; favoriteIds: string[] };

const without = (ids: TagId[], id: TagId) => ids.filter((x) => x !== id);

/** Deletes a tag and detaches it from every entry, plan, favorite and the remembered tags. */
export function deleteTag(data: TagScope, id: TagId): { next: TagScope; removed: RemovedTag | null } {
  const tag = data.tags.find((t) => t.id === id);
  if (!tag) return { next: data, removed: null };
  const has = (x: { tagIds: TagId[] }) => x.tagIds.includes(id);
  const removed: RemovedTag = {
    tag,
    entryIds: data.entries.filter(has).map((e) => e.id),
    planIds: data.plans.filter((p) => has(p.template)).map((p) => p.id),
    favoriteIds: data.favorites.filter((f) => has(f.template)).map((f) => f.id),
  };
  const lu = data.lastUsed;
  return {
    removed,
    next: {
      tags: data.tags.filter((t) => t.id !== id),
      entries: data.entries.map((e) => (has(e) ? { ...e, tagIds: without(e.tagIds, id) } : e)),
      plans: data.plans.map((p) => (has(p.template) ? { ...p, template: { ...p.template, tagIds: without(p.template.tagIds, id) } } : p)),
      favorites: data.favorites.map((f) =>
        has(f.template) ? { ...f, template: { ...f.template, tagIds: without(f.template.tagIds, id) } } : f,
      ),
      lastUsed: {
        ...lu,
        income: { ...lu.income, tagIds: without(lu.income.tagIds, id) },
        expense: { ...lu.expense, tagIds: without(lu.expense.tagIds, id) },
        trade: { tagIds: without(lu.trade.tagIds, id) },
      },
    },
  };
}

/** Undo of deleteTag. Re-attaches only to records that still exist; running it twice changes nothing more. */
export function restoreTag(data: TagScope, r: RemovedTag): TagScope {
  const attach = (ids: TagId[]) => (ids.includes(r.tag.id) ? ids : [...ids, r.tag.id]);
  return {
    ...data,
    tags: data.tags.some((t) => t.id === r.tag.id) ? data.tags : [...data.tags, r.tag],
    entries: data.entries.map((e) => (r.entryIds.includes(e.id) ? { ...e, tagIds: attach(e.tagIds) } : e)),
    plans: data.plans.map((p) => (r.planIds.includes(p.id) ? { ...p, template: { ...p.template, tagIds: attach(p.template.tagIds) } } : p)),
    favorites: data.favorites.map((f) =>
      r.favoriteIds.includes(f.id) ? { ...f, template: { ...f.template, tagIds: attach(f.template.tagIds) } } : f,
    ),
  };
}

// ---- favorites ----

export const renameFavorite = (favorites: readonly Favorite[], id: string, name: string) =>
  favorites.map((f) => (f.id === id ? { ...f, name } : f));

/** Puts a removed item back at its old position unless it is already there (undo, idempotent). */
export function reinsert<T extends { id: string }>(list: readonly T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return [...list];
  const next = [...list];
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}
