import { StyleSheet, View } from 'react-native';

import { nextTagColor, parseName } from '@/domain/taxonomy';
import type { TagId } from '@/domain/types';
import { toggle } from '@/domain/filter';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Label } from '@/ui/label';
import { Toggle } from '@/ui/toggle';
import { space } from '@/ui/tokens';

import { InlineCreate } from './inline-create';
import { useFocusLater } from './use-focus-later';

/** Any number of tags, as toggle pills in their own colors, with "＋ 새 태그" in place. */
export function TagPicker({ value, onChange }: { value: TagId[]; onChange: (ids: TagId[]) => void }) {
  const tax = useTaxonomy();
  const addTag = useLedger((s) => s.addTag);
  const { register, focusLater } = useFocusLater<TagId>();

  const create = (text: string) => {
    const r = parseName(text, tax.tags);
    if ('error' in r) return ko.nameError[r.error];
    const id = addTag(r.name, nextTagColor(tax.tags));
    onChange([...value, id]);
    focusLater(id, ko.entryForm.created(r.name));
    return null;
  };

  return (
    <View style={styles.block}>
      <Label>{ko.entryForm.tags}</Label>
      {tax.tags.length > 0 ? (
        <View role="group" aria-label={ko.entryForm.tags} style={styles.wrap}>
          {tax.tags.map((t) => (
            <Toggle
              key={t.id}
              ref={(el) => register(t.id, el)}
              label={t.name}
              color={t.color}
              pressed={value.includes(t.id)}
              onPressedChange={() => onChange(toggle(value, t.id))}
            />
          ))}
        </View>
      ) : null}
      <InlineCreate buttonLabel={ko.entryForm.newTag} fieldLabel={ko.entryForm.newTagName} onSubmit={create} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
