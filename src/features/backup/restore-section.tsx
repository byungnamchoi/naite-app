import { Cloud, FileUp, History, LockOpen, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import type { BackupProblem, EncryptedBackup } from '@/domain/backup';
import { toISODate } from '@/domain/dates';
import { formatAsOf, formatNumber, formatYmd } from '@/lib/format';
import { showToast } from '@/store/toast';
import { useLedger } from '@/store/ledger';
import { useSyncing } from '@/store/sync';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/card';
import { Field } from '@/ui/field';
import { Progress } from '@/ui/progress';
import { Section } from '@/ui/section';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';

import type { Opened, OpenResult, RestoreMode } from './actions';
import { applyRestore, confirmOwner, pickBackup, undoPoint, undoRestore, unlockBackup } from './actions';
import type { Status } from './status';
import { StatusLine } from './status';
import { useKdfProgress } from './use-kdf-progress';

const t = ko.backup.restore;
const n = (x: number) => formatNumber(x);
const MODES: readonly RestoreMode[] = ['replace', 'merge'];

type Step =
  | { kind: 'idle' }
  | { kind: 'problem'; problem: BackupProblem }
  | { kind: 'locked'; name: string; doc: EncryptedBackup }
  | { kind: 'ready'; opened: Opened };

const fileDate = (iso: string) => formatYmd(toISODate(new Date(iso)));

/** 불러오기: pick, unlock if sealed, look before replacing, and a way back. */
export function RestoreSection({ busy, setBusy }: { busy: boolean; setBusy: (b: boolean) => void }) {
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [mode, setMode] = useState<RestoreMode>('replace');
  const [status, setStatus] = useState<Status | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [undoAt, setUndoAt] = useState<string | null>(null);
  const entriesNow = useLedger((s) => s.entries.length);
  const progress = useKdfProgress(working === t.opening);

  useEffect(() => {
    void undoPoint().then(setUndoAt);
  }, []);

  const show = (r: OpenResult) => {
    if (r.kind === 'cancel') return;
    if (r.kind === 'problem') {
      if (r.problem === 'wrong-password') {
        setPasswordError(t.problems['wrong-password']);
        return;
      }
      setStep({ kind: 'problem', problem: r.problem });
      return;
    }
    setPassword('');
    setPasswordError(null);
    setMode('replace');
    setStep(r.kind === 'locked' ? { kind: 'locked', name: r.name, doc: r.doc } : { kind: 'ready', opened: r.opened });
  };

  const run = async <T,>(label: string, task: () => Promise<T>): Promise<T> => {
    setBusy(true);
    setWorking(label);
    AccessibilityInfo.announceForAccessibility(label);
    try {
      return await task();
    } finally {
      setBusy(false);
      setWorking(null);
    }
  };

  const pick = async () => {
    setStatus(null);
    show(await run(t.reading, pickBackup));
  };

  const unlock = async (name: string, doc: EncryptedBackup) => {
    if (!password) return setPasswordError(t.problems['wrong-password']);
    show(await run(t.opening, () => unlockBackup(name, doc, password)));
  };

  const undo = async () => {
    if (!(await confirmOwner())) return setStatus({ tone: 'error', text: ko.backup.authFailed });
    const ok = await undoRestore();
    setUndoAt(ok ? null : undoAt);
    setStatus(ok ? { tone: 'done', text: t.undone } : { tone: 'error', text: t.failed });
  };

  const apply = async (opened: Opened) => {
    if (!(await confirmOwner())) return setStatus({ tone: 'error', text: ko.backup.authFailed });
    const done = await applyRestore(opened, mode);
    if (!done) return setStatus({ tone: 'error', text: t.failed });
    setStep({ kind: 'idle' });
    setUndoAt(await undoPoint());
    const text = mode === 'replace' ? t.replaced(n(done.entries)) : t.merged(n(done.added));
    setStatus({ tone: 'done', text });
    showToast(text, { label: ko.common.undo, run: () => void undo() });
  };

  const cancel = () => {
    setStep({ kind: 'idle' });
    setPassword('');
    setPasswordError(null);
  };

  return (
    <Section title={t.title} description={t.hint} level={2}>
      {step.kind === 'idle' ? <Button label={t.pick} icon={FileUp} variant="outline" onPress={() => void pick()} disabled={busy} /> : null}

      {step.kind === 'problem' ? (
        <>
          <Alert variant="destructive" description={`${t.problems[step.problem]} ${t.unchanged}`} live="assertive" />
          <Button label={t.pickAnother} icon={FileUp} variant="outline" onPress={() => void pick()} disabled={busy} />
        </>
      ) : null}

      {step.kind === 'locked' ? (
        <View style={styles.group}>
          <Text {...KEEP_WORDS}>{t.locked(step.name)}</Text>
          <Field
            label={t.password}
            value={password}
            onChangeText={(v) => (setPassword(v), setPasswordError(null))}
            secureTextEntry
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            error={passwordError}
            onSubmitEditing={() => void unlock(step.name, step.doc)}
          />
          <Button label={t.unlock} icon={LockOpen} onPress={() => void unlock(step.name, step.doc)} disabled={busy} />
          <Button label={t.pickAnother} variant="outline" onPress={() => void pick()} disabled={busy} />
        </View>
      ) : null}

      {step.kind === 'ready' ? (
        <Preview opened={step.opened} mode={mode} setMode={setMode} entriesNow={entriesNow}>
          <Button label={t.confirm} onPress={() => void apply(step.opened)} disabled={busy} />
          <Button label={t.cancel} variant="outline" onPress={cancel} disabled={busy} />
        </Preview>
      ) : null}

      {working ? (
        <View style={styles.group}>
          <Text tone="muted-foreground" role="status" {...KEEP_WORDS}>
            {working}
          </Text>
          {progress !== null ? <Progress label={working} value={progress} /> : null}
        </View>
      ) : null}
      <StatusLine status={status} />

      {undoAt && step.kind === 'idle' ? (
        <View style={styles.group}>
          <Button label={t.undo} icon={History} variant="outline" onPress={() => void undo()} disabled={busy} />
          <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
            {t.undoHint(formatAsOf(undoAt))}
          </Text>
        </View>
      ) : null}
    </Section>
  );
}

function Preview({
  opened,
  mode,
  setMode,
  entriesNow,
  children,
}: {
  opened: Opened;
  mode: RestoreMode;
  setMode: (m: RestoreMode) => void;
  entriesNow: number;
  children: React.ReactNode;
}) {
  const s = opened.summary;
  const m = opened.merge;
  const syncing = useSyncing();
  const lines = [
    t.entries(n(s.entries.total), n(s.entries.income), n(s.entries.expense), n(s.entries.trade)),
    s.firstDate && s.lastDate ? t.range(formatYmd(s.firstDate), formatYmd(s.lastDate)) : t.noEntries,
    t.instruments(n(s.instruments)),
    t.plans(n(s.plans)),
    t.categories(n(s.categories)),
    t.tags(n(s.tags)),
    t.favorites(n(s.favorites)),
  ];
  const what =
    mode === 'replace'
      ? t.replaceWhat(n(entriesNow), n(s.entries.total))
      : t.mergeWhat(n(m.added.entries), n(s.entries.total - m.added.entries));
  return (
    <View style={styles.group}>
      <Card>
        <CardHeader>
          <CardTitle level={3}>{t.preview}</CardTitle>
        </CardHeader>
        <CardContent style={styles.lines}>
          <Text tone="muted-foreground" {...KEEP_WORDS}>
            {t.madeAt(opened.name, fileDate(opened.doc.createdAt), opened.doc.appVersion)}
          </Text>
          {lines.map((line) => (
            <Text key={line} {...KEEP_WORDS}>
              {line}
            </Text>
          ))}
          {opened.dropped > 0 ? (
            <Text tone="destructive" {...KEEP_WORDS}>
              {t.dropped(n(opened.dropped))}
            </Text>
          ) : null}
        </CardContent>
      </Card>
      <ToggleGroup label={t.mode} options={MODES.map((k) => ({ key: k, label: t.modes[k] }))} value={mode} onChange={setMode} />
      <Text aria-live="polite" {...KEEP_WORDS}>
        {what}
      </Text>
      {mode === 'merge' && m.conflicts > 0 ? (
        <Text tone="muted-foreground" {...KEEP_WORDS}>
          {t.conflicts(n(m.conflicts))}
        </Text>
      ) : null}
      {mode === 'replace' && syncing ? <Alert icon={Cloud} description={ko.sync.replaceWarning} /> : null}
      <Alert icon={ShieldCheck} description={t.safety} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[3] },
  lines: { gap: space[1] },
});
