import { LogIn, Mail, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PASSWORD_MIN } from '@/domain/backup';
import { StatusLine } from '@/features/backup/status';
import type { Status } from '@/features/backup/status';
import type { SyncController } from '@/store/sync-controller';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { TextLink } from '@/ui/link';
import { Section } from '@/ui/section';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

import { resultText } from './text';

const t = ko.sync.account;
type Mode = 'signIn' | 'signUp';

/** Signed out: sign in, or make an account, with an email address and a password. */
export function AccountSection({ sync }: { sync: SyncController }) {
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  const emailError = () => (email.trim().includes('@') ? undefined : email.trim() ? ko.sync.authProblems['invalid-email'] : t.needEmail);

  const submit = async () => {
    setStatus(null);
    const next = {
      email: emailError(),
      password: !password ? t.needPassword : mode === 'signUp' && password.length < PASSWORD_MIN ? t.tooShort(PASSWORD_MIN) : undefined,
    };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    const r = await (mode === 'signUp' ? sync.signUp(email, password) : sync.signIn(email, password));
    setBusy(false);
    if (r !== 'ok') return setStatus({ tone: 'error', text: resultText(r) });
    setPassword('');
  };

  const reset = async () => {
    setStatus(null);
    const error = emailError();
    setErrors({ email: error });
    if (error) return;
    setBusy(true);
    const r = await sync.resetPassword(email);
    setBusy(false);
    setStatus(r === 'ok' ? { tone: 'done', text: t.resetSent } : { tone: 'error', text: resultText(r) });
  };

  return (
    <Section title={t.title} level={2}>
      <ToggleGroup
        label={t.mode}
        options={[
          { key: 'signIn', label: t.signIn },
          { key: 'signUp', label: t.signUp },
        ]}
        value={mode}
        onChange={(m) => (setMode(m), setErrors({}), setStatus(null))}
      />
      <View style={styles.fields}>
        <Field
          label={t.email}
          value={email}
          onChangeText={(v) => (setEmail(v), setErrors({}))}
          keyboardType="email-address"
          inputMode="email"
          autoComplete="email"
          textContentType="username"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          description={t.emailHint}
          error={errors.email}
        />
        <Field
          label={t.password}
          value={password}
          onChangeText={(v) => (setPassword(v), setErrors({}))}
          secureTextEntry
          autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
          textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          description={mode === 'signUp' ? t.passwordHint(PASSWORD_MIN) : undefined}
          error={errors.password}
          onSubmitEditing={() => void submit()}
        />
      </View>
      <Button
        label={mode === 'signUp' ? t.signUp : t.signIn}
        icon={mode === 'signUp' ? UserPlus : LogIn}
        onPress={() => void submit()}
        disabled={busy}
      />
      {mode === 'signIn' ? <Button label={t.forgot} icon={Mail} variant="ghost" onPress={() => void reset()} disabled={busy} /> : null}
      {busy ? (
        <Text tone="muted-foreground" role="status">
          {t.working}
        </Text>
      ) : null}
      <StatusLine status={status} />
      <TextLink href="/legal/privacy" label={t.privacy} />
    </Section>
  );
}

const styles = StyleSheet.create({ fields: { gap: space[4] } });
