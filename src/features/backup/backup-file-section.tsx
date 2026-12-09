import { FileDown, KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { PASSWORD_MIN, passwordStrength } from '@/domain/backup';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Field } from '@/ui/field';
import { Progress } from '@/ui/progress';
import { Section } from '@/ui/section';
import { Switch } from '@/ui/switch';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { confirmOwner, exportBackup } from './actions';
import type { Status } from './status';
import { StatusLine } from './status';
import { useKdfProgress } from './use-kdf-progress';

const t = ko.backup.file;

/** 백업 파일: everything in one JSON file, optionally sealed with a password the app never keeps. */
export function BackupFileSection({ busy, setBusy }: { busy: boolean; setBusy: (b: boolean) => void }) {
  const [lock, setLock] = useState(true);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState<{ password?: string; again?: string }>({});
  const [status, setStatus] = useState<Status | null>(null);
  const [sealing, setSealing] = useState(false);
  const progress = useKdfProgress(sealing);

  const strength = passwordStrength(password);
  const make = async () => {
    setStatus(null);
    if (lock) {
      const next = {
        password: password.length < PASSWORD_MIN ? t.tooShort(PASSWORD_MIN) : undefined,
        again: password.length >= PASSWORD_MIN && again !== password ? t.mismatch : undefined,
      };
      setErrors(next);
      if (next.password || next.again) return;
    } else if (!(await confirmAsync(ko.backup.unprotected, ko.backup.unprotectedConfirm))) return;
    if (!(await confirmOwner())) return setStatus({ tone: 'error', text: ko.backup.authFailed });

    setBusy(true);
    setSealing(lock);
    if (lock) AccessibilityInfo.announceForAccessibility(t.sealing);
    const { result, name } = await exportBackup(lock ? password : null).catch(() => ({ result: 'failed' as const, name: '' }));
    setBusy(false);
    setSealing(false);
    if (result === 'failed') return setStatus({ tone: 'error', text: ko.backup.shareFailed });
    setPassword('');
    setAgain('');
    setStatus({ tone: 'done', text: result === 'downloaded' ? ko.backup.downloaded(name) : ko.backup.shared });
  };

  return (
    <Section title={t.title} description={t.hint} level={2}>
      <Switch label={t.lock} description={t.lockHint} checked={lock} disabled={busy} onChange={setLock} />
      {lock ? (
        <View style={styles.fields}>
          <Field
            label={t.password}
            value={password}
            onChangeText={(v) => (setPassword(v), setErrors({}))}
            secureTextEntry
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            description={password ? t.strength(t.strengths[strength]) : t.passwordHint(PASSWORD_MIN)}
            descriptionLive={password.length > 0}
            error={errors.password}
          />
          <Field
            label={t.confirm}
            value={again}
            onChangeText={(v) => (setAgain(v), setErrors({}))}
            secureTextEntry
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            description={t.confirmHint}
            error={errors.again}
          />
          <Alert icon={KeyRound} description={t.forget} />
        </View>
      ) : null}
      <Button label={t.make} icon={FileDown} onPress={() => void make()} disabled={busy} />
      {sealing ? (
        <View style={styles.fields}>
          <Text tone="muted-foreground" role="status">
            {t.sealing}
          </Text>
          {progress !== null ? <Progress label={t.sealing} value={progress} /> : null}
        </View>
      ) : null}
      <StatusLine status={status} />
    </Section>
  );
}

const styles = StyleSheet.create({ fields: { gap: space[4] } });
