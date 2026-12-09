import { StyleSheet, View } from 'react-native';

import type { CategoryId, CategoryKind } from '@/domain/types';
import { parseName } from '@/domain/taxonomy';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Label } from '@/ui/label';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

import { InlineCreate } from './inline-create';
import { useFocusLater } from './use-focus-later';

/**
 * One category of a kind, as radio pills in the user's order, with "＋ 새 분류" in place.
 * Hidden categories are not offered, except the one already chosen (an old entry keeps its own).
 */
export function CategoryPicker({
  kind,
  value,
  onChange,
  label = ko.entryForm.category,
}: {
  kind: CategoryKind;
  value: CategoryId;
  onChange: (id: CategoryId) => void;
  label?: string;
}) {
  const tax = useTaxonomy();
  const addCategory = useLedger((s) => s.addCategory);
  const { register, focusLater } = useFocusLater<CategoryId>();
  const current = tax.category(value);
  const options = [...tax.choosable(kind), ...(current?.hidden ? [current] : [])].map((c) => ({
    key: c.id,
    label: c.hidden ? `${c.name} (${ko.manage.hidden})` : c.name,
  }));

  const create = (text: string) => {
    const r = parseName(text, tax.categories(kind));
    if ('error' in r) return ko.nameError[r.error];
    const id = addCategory(kind, r.name);
    onChange(id);
    focusLater(id, ko.entryForm.created(r.name));
    return null;
  };

  return (
    <View style={styles.block}>
      <Label>{label}</Label>
      <ToggleGroup label={label} options={options} value={value} onChange={onChange} wrap itemRef={register} />
      <InlineCreate buttonLabel={ko.entryForm.newCategory} fieldLabel={ko.entryForm.newCategoryName} onSubmit={create} />
    </View>
  );
}

const styles = StyleSheet.create({ block: { gap: space[2] } });
