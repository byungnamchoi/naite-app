import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PASSWORD_MIN, passwordStrength } from '@/domain/backup';
import { useKdfProgress } from '@/features/backup/use-kdf-progress';
import { ko } from '@/strings/ko';
import { Field } from '@/ui/field';
import { Progress } from '@/ui/progress';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

const t = ko.sync.key;

/** A new sync passphrase typed twice, with its strength. `check` returns it, or null with the errors shown. */
export function useNewPassphrase() {
  const [value, setValue] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState<{ value?: string; again?: string }>({});
  const check = (): string | null => {
    const next = {
      value: value.length < PASSWORD_MIN ? t.tooShort(PASSWORD_MIN) : undefined,
      again: value.length >= PASSWORD_MIN && again !== value ? t.mismatch : undefined,
    };
    setErrors(next);
    return next.value || next.again ? null : value;
  };
  const reset = () => {
    setValue('');
    setAgain('');
    setErrors({});
  };
  return { value, setValue, again, setAgain, errors, setErrors, check, reset };
}

export function NewPassphraseFields({ form, disabled }: { form: ReturnType<typeof useNewPassphrase>; disabled: boolean }) {
  const strength = passwordStrength(form.value);
  return (
    <View style={styles.fields}>
      <Field
        label={t.passphrase}
        value={form.value}
        onChangeText={(v) => (form.setValue(v), form.setErrors({}))}
        secureTextEntry
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
        description={form.value ? t.strength(ko.backup.file.strengths[strength]) : t.hint(PASSWORD_MIN)}
        descriptionLive={form.value.length > 0}
        error={form.errors.value}
      />
      <Field
        label={t.again}
        value={form.again}
        onChangeText={(v) => (form.setAgain(v), form.setErrors({}))}
        secureTextEntry
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
        description={t.againHint}
        error={form.errors.again}
      />
    </View>
  );
}

/** While a passphrase becomes a key (seconds on iOS and Android): said, and shown as a bar where it reports progress. */
export function Deriving({ active }: { active: boolean }) {
  const progress = useKdfProgress(active);
  if (!active) return null;
  return (
    <View style={styles.fields}>
      <Text tone="muted-foreground" role="status">
        {t.deriving}
      </Text>
      {progress !== null ? <Progress label={t.deriving} value={progress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: space[4] } });
