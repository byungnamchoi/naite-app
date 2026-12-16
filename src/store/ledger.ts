import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { LEDGER_VERSION, migrateLedger } from '@/domain/migrate';
import { appendEntry } from '@/domain/plans';
import { sampleData } from '@/domain/sample';
import type { RemovedTag } from '@/domain/taxonomy';
import * as tax from '@/domain/taxonomy';
import type {
  CategoryId,
  CategoryKind,
  Entry,
  Favorite,
  FavoriteTemplate,
  FxSnapshot,
  Instrument,
  ISODate,
  LedgerData,
  Quote,
  RecurringPlan,
  Settings,
  Tag,
  TagColor,
  TagId,
} from '@/domain/types';
import { parseLedgerData } from '@/domain/validate';
import { newId } from '@/lib/id';
import { keepCopyBeforeMigration, ledgerStorage, removeLedgerCopies } from '@/services/storage';
import { ko } from '@/strings/ko';

export const STORE_NAME = 'naite-ledger';
const NAMES = ko.builtinCategory;

const replacedListeners = new Set<() => void>();
/**
 * Called after the whole ledger is replaced at once (모든 데이터 삭제, 샘플 데이터, 불러오기 and its
 * undo), after the new data is in place. Sync listens. Returns the unsubscribe.
 */
export function onLedgerReplaced(listener: () => void): () => void {
  replacedListeners.add(listener);
  return () => replacedListeners.delete(listener);
}
const replaced = () => replacedListeners.forEach((l) => l());

type Actions = {
  /** Idempotent for plan entries: a second record of the same plan-month is ignored. */
  addEntry: (entry: Entry) => void;
  updateEntry: (entry: Entry) => void;
  /** Returns what was removed and where, for 되돌리기. */
  deleteEntry: (id: string) => { entry: Entry; index: number } | null;
  restoreEntry: (entry: Entry, index: number) => void;
  savePlan: (plan: RecurringPlan) => void;
  deletePlan: (id: string) => void;
  addInstrument: (instrument: Instrument) => void;
  removeInstrument: (symbol: string) => void;
  setQuotes: (quotes: Quote[]) => void;
  /** Puts prices back as they were (the undo of a save): a symbol mapped to null had none. */
  restoreQuotes: (previous: Readonly<Record<string, Quote | null>>) => void;
  /** The reference rates just received, parsed at the client. */
  setFx: (fx: FxSnapshot) => void;
  updateSettings: (patch: Partial<Omit<Settings, 'projection'>>) => void;
  updateProjection: (patch: Partial<Settings['projection']>) => void;
  loadSample: (today: ISODate) => void;
  /** Empties the ledger (keeping the app lock and automatic-rate choices) and deletes the backup copies beside it. */
  clearAll: () => void;
  /** Puts a whole validated ledger in place at once (불러오기 and its undo). */
  replaceAll: (data: LedgerData) => void;

  // Names arrive validated by parseName at the form.
  addCategory: (kind: CategoryKind, name: string) => CategoryId;
  renameCategory: (id: CategoryId, name: string) => void;
  moveCategory: (id: CategoryId, delta: -1 | 1) => void;
  setCategoryHidden: (id: CategoryId, hidden: boolean) => void;
  /** Only for an unused category of the user's own (canDeleteCategory). */
  deleteCategory: (id: CategoryId) => void;
  addTag: (name: string, color: TagColor) => TagId;
  updateTag: (id: TagId, patch: Partial<Omit<Tag, 'id'>>) => void;
  deleteTag: (id: TagId) => RemovedTag | null;
  restoreTag: (removed: RemovedTag) => void;
  addFavorite: (name: string, template: FavoriteTemplate) => string;
  renameFavorite: (id: string, name: string) => void;
  deleteFavorite: (id: string) => { favorite: Favorite; index: number } | null;
  restoreFavorite: (favorite: Favorite, index: number) => void;
};

type Runtime = {
  hydrated: boolean;
  /** Rows dropped by validation on the last load. */
  droppedOnLoad: number;
};

export type LedgerState = LedgerData & Runtime & Actions;

/** What is persisted: the ledger without the actions and runtime flags. */
export const ledgerData = (s: LedgerData): LedgerData => ({
  entries: s.entries,
  plans: s.plans,
  instruments: s.instruments,
  quotes: s.quotes,
  fx: s.fx,
  settings: s.settings,
  categories: s.categories,
  tags: s.tags,
  favorites: s.favorites,
  lastUsed: s.lastUsed,
});

export const useLedger = create<LedgerState>()(
  persist(
    (set, get) => ({
      ...tax.emptyLedgerData(NAMES),
      hydrated: false,
      droppedOnLoad: 0,

      addEntry: (entry) =>
        set((s) => ({ entries: appendEntry(s.entries, entry) as Entry[], lastUsed: tax.rememberUsed(s.lastUsed, entry) })),
      updateEntry: (entry) => set((s) => ({ entries: s.entries.map((e) => (e.id === entry.id ? entry : e)) })),
      deleteEntry: (id) => {
        const index = get().entries.findIndex((e) => e.id === id);
        if (index < 0) return null;
        const entry = get().entries[index];
        set((s) => ({ entries: s.entries.filter((e) => e.id !== id) }));
        return { entry, index };
      },
      restoreEntry: (entry, index) => set((s) => ({ entries: tax.reinsert(s.entries, entry, index) })),

      savePlan: (plan) =>
        set((s) => ({
          plans: s.plans.some((p) => p.id === plan.id) ? s.plans.map((p) => (p.id === plan.id ? plan : p)) : [...s.plans, plan],
        })),
      deletePlan: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),

      addInstrument: (instrument) => set((s) => ({ instruments: { ...s.instruments, [instrument.symbol]: instrument } })),
      removeInstrument: (symbol) =>
        set((s) => {
          const { [symbol]: _removed, ...instruments } = s.instruments;
          return { instruments };
        }),

      setQuotes: (quotes) => set((s) => ({ quotes: { ...s.quotes, ...Object.fromEntries(quotes.map((q) => [q.symbol, q])) } })),
      restoreQuotes: (previous) =>
        set((s) => {
          const quotes = { ...s.quotes };
          for (const [symbol, q] of Object.entries(previous)) {
            if (q) quotes[symbol] = q;
            else delete quotes[symbol];
          }
          return { quotes };
        }),
      setFx: (fx) => set({ fx }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      updateProjection: (patch) => set((s) => ({ settings: { ...s.settings, projection: { ...s.settings.projection, ...patch } } })),

      loadSample: (today) => {
        set((s) => {
          const sample = sampleData(today, NAMES);
          // Keep the user's choices about the device when swapping data: the lock, and whether rates are fetched.
          const { appLock, autoFx, autoFxSince } = s.settings;
          return { ...sample, fx: s.fx, settings: { ...sample.settings, appLock, autoFx, autoFxSince } };
        });
        replaced();
      },
      clearAll: () => {
        set((s) => {
          const empty = tax.emptyLedgerData(NAMES);
          const { appLock, autoFx, autoFxSince } = s.settings;
          return { ...empty, settings: { ...empty.settings, appLock, autoFx, autoFxSince } };
        });
        // Everything means the old-format backup and any set-aside copy too.
        void removeLedgerCopies(STORE_NAME);
        replaced();
      },
      replaceAll: (data) => {
        set({ ...data, droppedOnLoad: 0 });
        replaced();
      },

      addCategory: (kind, name) => {
        const id = newId() as CategoryId;
        set((s) => ({ categories: tax.addCategory(s.categories, { id, kind, name }) }));
        return id;
      },
      renameCategory: (id, name) => set((s) => ({ categories: tax.renameCategory(s.categories, id, name) })),
      moveCategory: (id, delta) => set((s) => ({ categories: tax.moveCategory(s.categories, id, delta) })),
      setCategoryHidden: (id, hidden) => set((s) => ({ categories: tax.setCategoryHidden(s.categories, id, hidden) })),
      deleteCategory: (id) => set((s) => (tax.canDeleteCategory(s, id) ? { categories: tax.deleteCategory(s.categories, id) } : {})),

      addTag: (name, color) => {
        const id = newId() as TagId;
        set((s) => ({ tags: tax.addTag(s.tags, { id, name, color }) }));
        return id;
      },
      updateTag: (id, patch) => set((s) => ({ tags: tax.updateTag(s.tags, id, patch) })),
      deleteTag: (id) => {
        const { next, removed } = tax.deleteTag(get(), id);
        set(next);
        return removed;
      },
      restoreTag: (removed) => set((s) => tax.restoreTag(s, removed)),

      addFavorite: (name, template) => {
        const id = newId();
        set((s) => ({ favorites: [...s.favorites, { id, name, template }] }));
        return id;
      },
      renameFavorite: (id, name) => set((s) => ({ favorites: tax.renameFavorite(s.favorites, id, name) })),
      deleteFavorite: (id) => {
        const index = get().favorites.findIndex((f) => f.id === id);
        if (index < 0) return null;
        const favorite = get().favorites[index];
        set((s) => ({ favorites: s.favorites.filter((f) => f.id !== id) }));
        return { favorite, index };
      },
      restoreFavorite: (favorite, index) => set((s) => ({ favorites: tax.reinsert(s.favorites, favorite, index) })),
    }),
    {
      name: STORE_NAME,
      version: LEDGER_VERSION,
      storage: createJSONStorage(() => ledgerStorage),
      partialize: (s): LedgerData => ledgerData(s),
      // An older blob: keep a copy of it as stored, then upgrade it step by step
      // (src/domain/migrate.ts). `merge` below validates the result.
      migrate: async (persisted, version) => {
        await keepCopyBeforeMigration(STORE_NAME, version);
        return migrateLedger(persisted, version, NAMES, new Date()) as LedgerData;
      },
      merge: (persisted, current) => {
        const { data, dropped } = parseLedgerData(persisted, NAMES);
        return { ...current, ...data, droppedOnLoad: dropped };
      },
      onRehydrateStorage: () => () => {
        useLedger.setState({ hydrated: true });
      },
    },
  ),
);
