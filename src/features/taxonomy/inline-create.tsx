import type { LucideIcon } from 'lucide-react-native';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { space } from '@/ui/tokens';

import { useFocusLater } from './use-focus-later';

/**
 * "＋ 새 분류" inside a picker: opens a name field in place, so the user never leaves
 * the form. `onSubmit` returns an error message, or null when it created the record
 * (the picker then moves focus to the new option). Cancel hands focus back to the button.
 */
export function InlineCreate({
  buttonLabel,
  fieldLabel,
  onSubmit,
  icon = Plus,
  initialText = () => '',
  placeholder = ko.manage.newPlaceholder,
}: {
  buttonLabel: string;
  fieldLabel: string;
  onSubmit: (text: string) => string | null;
  icon?: LucideIcon;
  /** The name to start from when the field opens. */
  initialText?: () => string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { register, focusLater } = useFocusLater<'button'>();

  const close = (returnFocus: boolean) => {
    setOpen(false);
    setText('');
    setError(null);
    if (returnFocus) focusLater('button');
  };
  const submit = () => {
    const err = onSubmit(text);
    if (err) setError(err);
    else close(false);
  };

  if (!open) {
    return (
      <Button
        ref={(el) => register('button', el)}
        label={buttonLabel}
        icon={icon}
        variant="ghost"
        size="sm"
        onPress={() => {
          setText(initialText());
          setOpen(true);
        }}
        style={styles.start}
      />
    );
  }
  return (
    <View style={styles.form}>
      <Field
        label={fieldLabel}
        value={text}
        onChangeText={(t) => (setText(t), setError(null))}
        placeholder={placeholder}
        error={error}
        autoFocus
        maxLength={40}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <View style={styles.actions}>
        <Button label={ko.common.create} onPress={submit} style={styles.grow} />
        <Button label={ko.common.cancel} variant="outline" onPress={() => close(true)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  form: { gap: space[2] },
  actions: { flexDirection: 'row', gap: space[2] },
  grow: { flex: 1 },
});
