import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CATEGORY_KINDS, TAG_COLOR_KEYS } from '@/domain/categories';
import { canDeleteCategory, canHideCategory, categoryUsage, nextTagColor, parseName, tagUsage } from '@/domain/taxonomy';
import type { Category, CategoryKind, Favorite, Tag, TagColor } from '@/domain/types';
import { formatWon } from '@/lib/format';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { showToast } from '@/store/toast';
import { ko } from '@/strings/ko';
import { Badge } from '@/ui/badge';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { List, ListItem } from '@/ui/list';
import { Section } from '@/ui/section';
import { Sheet } from '@/ui/sheet';
import { Switch } from '@/ui/switch';
import { Tabs } from '@/ui/tabs';
import { Text } from '@/ui/text';
import { TagLabel } from '@/ui/toggle';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

import { InlineCreate } from './inline-create';
import { useFocusLater } from './use-focus-later';

type Tab = 'categories' | 'tags' | 'favorites';

/** A name field with 저장; `onSave` returns an error message or null. */
function NameEditor({ initial, onSave, children }: { initial: string; onSave: (name: string) => string | null; children?: ReactNode }) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const save = () => setError(onSave(text));
  return (
    <View style={styles.editor}>
      <Field
        label={ko.manage.name}
        value={text}
        onChangeText={(t) => (setText(t), setError(null))}
        error={error}
        maxLength={40}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Button label={ko.common.save} variant="secondary" onPress={save} />
      {children}
    </View>
  );
}

/** A row with its name, a short status, and 고치기 that opens its editor in place. */
function ManagedRow({
  title,
  meta,
  editing,
  onEdit,
  leading,
  controls,
  editor,
}: {
  title: ReactNode;
  meta?: string;
  editing: boolean;
  onEdit: () => void;
  leading?: string;
  controls?: ReactNode;
  editor: ReactNode;
}) {
  return (
    <View style={styles.rowWrap}>
      <View style={styles.row}>
        <View style={styles.rowText}>
          {title}
          {meta ? (
            <Text size="xs" tone="muted-foreground">
              {meta}
            </Text>
          ) : null}
        </View>
        {controls}
        <Button label={ko.manage.edit(leading ?? '')} icon={Pencil} size="icon" variant="ghost" expanded={editing} onPress={onEdit} />
      </View>
      {editing ? editor : null}
    </View>
  );
}

function CategoryList({ kind }: { kind: CategoryKind }) {
  const tax = useTaxonomy();
  const entries = useLedger((s) => s.entries);
  const plans = useLedger((s) => s.plans);
  const favorites = useLedger((s) => s.favorites);
  const categories = useLedger((s) => s.categories);
  const data = { entries, plans, favorites, categories };
  const store = useLedger.getState;
  const [editing, setEditing] = useState<string | null>(null);
  const { register, focusLater } = useFocusLater<string>();
  const list = tax.categories(kind);

  const move = (c: Category, delta: -1 | 1, index: number) => {
    store().moveCategory(c.id, delta);
    // Keep focus on the arrow that was pressed; at the end of the list, on the other one.
    const end = (delta < 0 && index === 1) || (delta > 0 && index === list.length - 2);
    focusLater(`${c.id}:${end ? -delta : delta}`);
  };

  return (
    <Section title={kind === 'expense' ? ko.manage.expense : ko.manage.income} level={2}>
      <List label={kind === 'expense' ? ko.manage.expense : ko.manage.income}>
        {list.map((c, i) => {
          const used = categoryUsage(data, c.id);
          return (
            <ListItem key={c.id} divider={i < list.length - 1} style={styles.item}>
              <ManagedRow
                leading={c.name}
                title={
                  <View style={styles.titleRow}>
                    <Text weight="medium">{c.name}</Text>
                    {c.hidden ? <Badge label={ko.manage.hidden} variant="secondary" /> : null}
                  </View>
                }
                meta={used > 0 ? ko.manage.inUse(used) : undefined}
                editing={editing === c.id}
                onEdit={() => setEditing((e) => (e === c.id ? null : c.id))}
                controls={
                  <>
                    <Button
                      ref={(el) => register(`${c.id}:-1`, el)}
                      label={ko.manage.moveUp(c.name)}
                      icon={ArrowUp}
                      size="icon"
                      variant="ghost"
                      disabled={i === 0}
                      onPress={() => move(c, -1, i)}
                    />
                    <Button
                      ref={(el) => register(`${c.id}:1`, el)}
                      label={ko.manage.moveDown(c.name)}
                      icon={ArrowDown}
                      size="icon"
                      variant="ghost"
                      disabled={i === list.length - 1}
                      onPress={() => move(c, 1, i)}
                    />
                  </>
                }
                editor={
                  <NameEditor
                    initial={c.name}
                    onSave={(text) => {
                      const r = parseName(text, list, c.id);
                      if ('error' in r) return ko.nameError[r.error];
                      store().renameCategory(c.id, r.name);
                      setEditing(null);
                      return null;
                    }}>
                    <Switch
                      label={ko.manage.hide}
                      description={c.hidden || canHideCategory(data.categories, c.id) ? ko.manage.hideHint : ko.manage.lastVisible}
                      checked={c.hidden}
                      disabled={!c.hidden && !canHideCategory(data.categories, c.id)}
                      onChange={(h) => store().setCategoryHidden(c.id, h)}
                    />
                    {canDeleteCategory(data, c.id) ? (
                      <Button
                        label={ko.manage.deleteCategory}
                        icon={Trash2}
                        variant="outline"
                        onPress={() => {
                          store().deleteCategory(c.id);
                          showToast(ko.manage.categoryDeleted(c.name));
                        }}
                      />
                    ) : (
                      <Text size="xs" tone="muted-foreground">
                        {ko.manage.cannotDelete}
                      </Text>
                    )}
                  </NameEditor>
                }
              />
            </ListItem>
          );
        })}
      </List>
      <InlineCreate
        buttonLabel={ko.manage.newCategory}
        fieldLabel={ko.entryForm.newCategoryName}
        onSubmit={(text) => {
          const r = parseName(text, list);
          if ('error' in r) return ko.nameError[r.error];
          store().addCategory(kind, r.name);
          showToast(ko.manage.added(r.name));
          return null;
        }}
      />
    </Section>
  );
}

function TagList() {
  const tax = useTaxonomy();
  const entries = useLedger((s) => s.entries);
  const store = useLedger.getState;
  const [editing, setEditing] = useState<string | null>(null);

  const remove = async (t: Tag) => {
    const used = tagUsage(entries, t.id);
    if (used > 0 && !(await confirmAsync(ko.manage.tagDeleteConfirm(t.name, used), ko.common.delete))) return;
    const removed = store().deleteTag(t.id);
    if (!removed) return;
    setEditing(null);
    showToast(ko.manage.tagDeleted(t.name, removed.entryIds.length), { label: ko.common.undo, run: () => store().restoreTag(removed) });
  };

  return (
    <Section title={ko.manage.sections.tags} level={2}>
      <InlineCreate
        buttonLabel={ko.manage.newTag}
        fieldLabel={ko.entryForm.newTagName}
        onSubmit={(text) => {
          const r = parseName(text, tax.tags);
          if ('error' in r) return ko.nameError[r.error];
          store().addTag(r.name, nextTagColor(tax.tags));
          showToast(ko.manage.added(r.name));
          return null;
        }}
      />
      {tax.tags.length === 0 ? <Text tone="muted-foreground">{ko.manage.tagsEmpty}</Text> : null}
      <List label={ko.manage.sections.tags}>
        {tax.tags.map((t, i) => {
          const used = tagUsage(entries, t.id);
          return (
            <ListItem key={t.id} divider={i < tax.tags.length - 1} style={styles.item}>
              <ManagedRow
                leading={t.name}
                title={
                  <View style={styles.titleRow}>
                    <TagLabel name={t.name} color={t.color} />
                  </View>
                }
                meta={used > 0 ? ko.manage.inUse(used) : undefined}
                editing={editing === t.id}
                onEdit={() => setEditing((e) => (e === t.id ? null : t.id))}
                editor={
                  <NameEditor
                    initial={t.name}
                    onSave={(text) => {
                      const r = parseName(text, tax.tags, t.id);
                      if ('error' in r) return ko.nameError[r.error];
                      store().updateTag(t.id, { name: r.name });
                      setEditing(null);
                      return null;
                    }}>
                    <View style={styles.editor}>
                      <Label>{ko.manage.color}</Label>
                      <ToggleGroup<TagColor>
                        label={ko.manage.color}
                        options={TAG_COLOR_KEYS.map((k) => ({ key: k, label: ko.tagColor[k] }))}
                        value={t.color}
                        onChange={(color) => store().updateTag(t.id, { color })}
                        wrap
                      />
                    </View>
                    <Button label={ko.manage.deleteTag} icon={Trash2} variant="outline" onPress={() => void remove(t)} />
                  </NameEditor>
                }
              />
            </ListItem>
          );
        })}
      </List>
    </Section>
  );
}

function favoriteMeta(f: Favorite, categoryName: string, hidden: boolean): string {
  const t = f.template;
  const parts = [ko.entryKind[t.kind], categoryName];
  if (t.amountKRW !== undefined) parts.push(hidden ? ko.common.hiddenAmount : formatWon(t.amountKRW));
  if (t.memo) parts.push(t.memo);
  return parts.join(' · ');
}

function FavoriteList() {
  const tax = useTaxonomy();
  const favorites = useLedger((s) => s.favorites);
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const store = useLedger.getState;
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <Section title={ko.manage.sections.favorites} level={2}>
      {favorites.length === 0 ? <Text tone="muted-foreground">{ko.manage.favoritesEmpty}</Text> : null}
      <List label={ko.manage.sections.favorites}>
        {favorites.map((f, i) => (
          <ListItem key={f.id} divider={i < favorites.length - 1} style={styles.item}>
            <ManagedRow
              leading={f.name}
              title={<Text weight="medium">{f.name}</Text>}
              meta={favoriteMeta(f, tax.categoryName(f.template.categoryId), hidden)}
              editing={editing === f.id}
              onEdit={() => setEditing((e) => (e === f.id ? null : f.id))}
              editor={
                <NameEditor
                  initial={f.name}
                  onSave={(text) => {
                    const r = parseName(text, favorites, f.id);
                    if ('error' in r) return ko.nameError[r.error];
                    store().renameFavorite(f.id, r.name);
                    setEditing(null);
                    return null;
                  }}>
                  <Button
                    label={ko.manage.deleteFavorite}
                    icon={Trash2}
                    variant="outline"
                    onPress={() => {
                      const removed = store().deleteFavorite(f.id);
                      if (!removed) return;
                      setEditing(null);
                      showToast(ko.manage.favoriteDeleted(f.name), {
                        label: ko.common.undo,
                        run: () => store().restoreFavorite(removed.favorite, removed.index),
                      });
                    }}
                  />
                </NameEditor>
              }
            />
          </ListItem>
        ))}
      </List>
    </Section>
  );
}

/** 분류·태그·즐겨찾기: add, rename, reorder (with buttons), hide, recolor, delete. Opened from 설정. */
export function ManageSheet({ close }: { close: () => void }) {
  const [tab, setTab] = useState<Tab>('categories');
  return (
    <Sheet title={ko.manage.title} onClose={close}>
      <Tabs
        label={ko.manage.title}
        options={(['categories', 'tags', 'favorites'] as const).map((k) => ({ key: k, label: ko.manage.sections[k] }))}
        value={tab}
        onChange={setTab}
      />
      {tab === 'categories'
        ? CATEGORY_KINDS.slice()
            .reverse()
            .map((k) => <CategoryList key={k} kind={k} />)
        : null}
      {tab === 'tags' ? <TagList /> : null}
      {tab === 'favorites' ? <FavoriteList /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: space[1] },
  rowWrap: { flex: 1, gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  rowText: { flex: 1, gap: space[0.5] },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  editor: { gap: space[3], paddingBottom: space[3] },
});
