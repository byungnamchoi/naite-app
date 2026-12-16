import { KeyRound, RefreshCw, RotateCcw, TriangleAlert, Unlock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { KeyNeed } from '@/domain/sync/status';
import { StatusLine } from '@/features/backup/status';
import type { Status } from '@/features/backup/status';
import type { SyncController } from '@/store/sync-controller';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Disclosure } from '@/ui/disclosure';
import { Field } from '@/ui/field';
import { Section } from '@/ui/section';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { Deriving, NewPassphraseFields, useNewPassphrase } from './passphrase-fields';
import { resultText } from './text';

const t = ko.sync.key;

/** Signed in, without the data key yet: set the account's passphrase, or enter it. */
export function KeySection({ sync, need }: { sync: SyncController; need: KeyNeed }) {
  if (need === 'checking') {
    return (
      <Text tone="muted-foreground" role="status">
        {t.checking}
      </Text>
    );
  }
  if (need === 'unreachable') {
    return (
      <Alert
        variant="destructive"
        icon={TriangleAlert}
        description={t.unreachable}
        live="assertive"
        action={<Button label={t.retry} icon={RefreshCw} variant="outline" size="sm" onPress={() => void sync.recheckKey()} />}
      />
    );
  }
  return need === 'create' ? <CreateKey sync={sync} /> : <EnterKey sync={sync} changed={need === 'changed'} />;
}

function CreateKey({ sync }: { sync: SyncController }) {
  const form = useNewPassphrase();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const submit = async () => {
    setStatus(null);
    const passphrase = form.check();
    if (!passphrase || !(await confirmAsync(t.createConfirm, t.createSubmit))) return;
    setBusy(true);
    const r = await sync.setPassphrase(passphrase);
    setBusy(false);
    if (r === 'ok') form.reset();
    else setStatus({ tone: 'error', text: resultText(r) });
  };
  return (
    <Section title={t.createTitle} description={t.createHint} level={2}>
      {/* Said before anything is typed: there is no way back from a forgotten passphrase. */}
      <Alert icon={KeyRound} title={t.warningTitle} description={t.warning} />
      <NewPassphraseFields form={form} disabled={busy} />
      <Button label={t.createSubmit} icon={KeyRound} onPress={() => void submit()} disabled={busy} />
      <Deriving active={busy} />
      <StatusLine status={status} />
    </Section>
  );
}

function EnterKey({ sync, changed }: { sync: SyncController; changed: boolean }) {
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const fresh = useNewPassphrase();

  const submit = async () => {
    setStatus(null);
    if (!passphrase) return setError(t.needPassphrase);
    setBusy(true);
    const r = await sync.unlock(passphrase);
    setBusy(false);
    if (r === 'ok') return setPassphrase('');
    if (r === 'wrong-passphrase') setError(t.wrong);
    else setStatus({ tone: 'error', text: resultText(r) });
  };

  const startOver = async () => {
    setStatus(null);
    const next = fresh.check();
    if (!next || !(await confirmAsync(t.startOverConfirm, t.startOverConfirmLabel))) return;
    setBusy(true);
    const r = await sync.startOver(next);
    setBusy(false);
    if (r === 'ok') fresh.reset();
    else setStatus({ tone: 'error', text: resultText(r) });
  };

  return (
    <Section title={t.enterTitle} description={changed ? t.changedHint : t.enterHint} level={2}>
      <Field
        label={t.passphrase}
        value={passphrase}
        onChangeText={(v) => (setPassphrase(v), setError(null))}
        secureTextEntry
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        error={error}
        onSubmitEditing={() => void submit()}
      />
      <Button label={t.enterSubmit} icon={Unlock} onPress={() => void submit()} disabled={busy} />
      <Deriving active={busy} />
      <StatusLine status={status} />
      <Disclosure title={t.forgotTitle} open={forgotOpen} onToggle={() => setForgotOpen((o) => !o)}>
        <View style={styles.fields}>
          <Text tone="muted-foreground">{t.forgotBody}</Text>
          <Alert icon={KeyRound} description={t.warning} />
          <NewPassphraseFields form={fresh} disabled={busy} />
          <Button label={t.startOver} icon={RotateCcw} variant="destructive" onPress={() => void startOver()} disabled={busy} />
        </View>
      </Disclosure>
    </Section>
  );
}

const styles = StyleSheet.create({ fields: { gap: space[4] } });
