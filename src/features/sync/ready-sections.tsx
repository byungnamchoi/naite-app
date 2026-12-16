import { CircleAlert, CircleCheck, CloudOff, KeyRound, LogOut, RefreshCw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { SyncState } from '@/domain/sync/status';
import { StatusLine } from '@/features/backup/status';
import type { Status } from '@/features/backup/status';
import type { SyncController } from '@/store/sync-controller';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Field } from '@/ui/field';
import { TextLink } from '@/ui/link';
import { Section } from '@/ui/section';
import { Separator } from '@/ui/separator';
import { space } from '@/ui/tokens';

import { Deriving, NewPassphraseFields, useNewPassphrase } from './passphrase-fields';
import { resultText, syncedWhen } from './text';

const t = ko.sync;
type Ready = Extract<SyncState, { phase: 'ready' }>;

/** How the last run went, and 지금 동기화. The line is a live region, so a change is read out. */
export function StatusSection({ sync, state }: { sync: SyncController; state: Ready }) {
  const { status } = state;
  const syncing = status.kind === 'syncing';
  const line =
    status.kind === 'syncing'
      ? { icon: RefreshCw, text: t.status.syncing, destructive: false }
      : status.kind === 'offline'
        ? { icon: CloudOff, text: t.status.offline, destructive: false }
        : status.kind === 'error'
          ? { icon: CircleAlert, text: t.status.error(t.problems[status.problem]), destructive: true }
          : { icon: CircleCheck, text: state.syncedAt ? t.status.synced(syncedWhen(state.syncedAt)) : t.status.never, destructive: false };
  return (
    <Section title={t.status.title} level={2}>
      <Alert icon={line.icon} description={line.text} variant={line.destructive ? 'destructive' : 'default'} live="polite" />
      {state.conflicts > 0 && status.kind === 'idle' ? (
        <Alert icon={CircleAlert} description={t.status.conflicts(state.conflicts)} />
      ) : null}
      <Button
        label={status.kind === 'error' ? t.status.retry : t.status.syncNow}
        icon={RefreshCw}
        variant="outline"
        onPress={() => void sync.syncNow()}
        disabled={syncing}
      />
    </Section>
  );
}

export function ManageSections({ sync, email }: { sync: SyncController; email: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <ChangePassphrase sync={sync} busy={busy} setBusy={setBusy} />
      <Separator />
      <SignOut sync={sync} busy={busy} setBusy={setBusy} />
      <Separator />
      <DeleteAccount sync={sync} busy={busy} setBusy={setBusy} email={email} />
    </>
  );
}

type Busy = { sync: SyncController; busy: boolean; setBusy: (b: boolean) => void };

function ChangePassphrase({ sync, busy, setBusy }: Busy) {
  const form = useNewPassphrase();
  const [status, setStatus] = useState<Status | null>(null);
  const [deriving, setDeriving] = useState(false);
  const submit = async () => {
    setStatus(null);
    const passphrase = form.check();
    if (!passphrase || !(await confirmAsync(t.key.createConfirm, t.change.submit))) return;
    setBusy(true);
    setDeriving(true);
    const r = await sync.changePassphrase(passphrase);
    setBusy(false);
    setDeriving(false);
    if (r === 'ok') {
      form.reset();
      setStatus({ tone: 'done', text: t.change.done });
    } else setStatus({ tone: 'error', text: resultText(r) });
  };
  return (
    <Section title={t.change.title} description={t.change.hint} level={2}>
      <NewPassphraseFields form={form} disabled={busy} />
      <Button label={t.change.submit} icon={KeyRound} variant="outline" onPress={() => void submit()} disabled={busy} />
      <Deriving active={deriving} />
      <StatusLine status={status} />
    </Section>
  );
}

function SignOut({ sync, busy, setBusy }: Busy) {
  const out = async (keep: boolean) => {
    if (!keep && !(await confirmAsync(t.signOut.clearConfirm, t.signOut.clearConfirmLabel))) return;
    setBusy(true);
    await sync.signOut(keep);
    setBusy(false);
  };
  return (
    <Section title={t.signOut.title} description={t.signOut.hint} level={2}>
      <Button label={t.signOut.keep} icon={LogOut} variant="outline" onPress={() => void out(true)} disabled={busy} />
      <Button label={t.signOut.clear} icon={Trash2} variant="destructive" onPress={() => void out(false)} disabled={busy} />
    </Section>
  );
}

function DeleteAccount({ sync, busy, setBusy, email }: Busy & { email: string }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const submit = async () => {
    setStatus(null);
    if (!password) return setError(t.account.needPassword);
    if (!(await confirmAsync(t.remove.confirm, t.remove.confirmLabel))) return;
    setBusy(true);
    const r = await sync.deleteAccount(password);
    setBusy(false);
    if (r === 'ok') return;
    if (r === 'invalid-credentials') setError(t.authProblems['invalid-credentials']);
    else setStatus({ tone: 'error', text: resultText(r) });
  };
  return (
    <Section title={t.remove.title} description={t.remove.hint} level={2}>
      <View style={styles.fields}>
        {/* For password managers: the account this password belongs to. */}
        <Field
          label={t.account.email}
          value={email}
          onChangeText={() => undefined}
          editable={false}
          autoComplete="email"
          textContentType="username"
        />
        <Field
          label={t.remove.password}
          value={password}
          onChangeText={(v) => (setPassword(v), setError(null))}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          description={t.remove.passwordHint}
          error={error}
        />
      </View>
      <Button label={t.remove.submit} icon={Trash2} variant="destructive" onPress={() => void submit()} disabled={busy} />
      <StatusLine status={status} />
      <TextLink href="/legal/privacy" label={t.remove.web} />
    </Section>
  );
}

const styles = StyleSheet.create({ fields: { gap: space[4] } });
