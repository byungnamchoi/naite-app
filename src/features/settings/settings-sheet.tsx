import { router } from 'expo-router';
import { Archive, Cloud, Database, Info, Lock, ShieldCheck, Tags, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import { CAN } from '@/config/data-sources';
import { autoFxOn } from '@/domain/fx';
import { LIMITS, parseNumberInput } from '@/domain/validate';
import { appSourceFacts } from '@/features/legal/env';
import { numberText } from '@/lib/number-field';
import { isEncryptedAtRest } from '@/services/storage';
import { today } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { disableLock, enableLock } from '@/store/lock';
import { syncController, useSyncState } from '@/store/sync';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Field } from '@/ui/field';
import { TextLink } from '@/ui/link';
import { Section } from '@/ui/section';
import { Separator } from '@/ui/separator';
import { Sheet, SHEET_ACTION } from '@/ui/sheet';
import { Switch } from '@/ui/switch';
import { Text } from '@/ui/text';

const LOCK_SUPPORTED = Platform.OS !== 'web';

export function SettingsSheet({ close }: { close: () => void }) {
  const settings = useLedger((s) => s.settings);
  const dropped = useLedger((s) => s.droppedOnLoad);
  const updateSettings = useLedger((s) => s.updateSettings);
  const loadSample = useLedger((s) => s.loadSample);
  const clearAll = useLedger((s) => s.clearAll);
  const facts = appSourceFacts();
  const syncState = useSyncState();
  const syncing = syncState.phase === 'ready';
  /** A whole-ledger change while signed in reaches every device: say so in the question. */
  const withSync = (question: string) => (syncing ? `${question}\n\n${ko.sync.replaceWarning}` : question);

  const [cash, setCash] = useState(() => (settings.openingCashKRW > 0 ? numberText(settings.openingCashKRW, 'amount') : ''));
  const [cashError, setCashError] = useState<string | null>(null);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);

  const save = () => {
    const value = cash.trim() === '' ? 0 : parseNumberInput(cash, LIMITS.openingCashKRW);
    if (value === null) return setCashError(ko.settings.openingCashError);
    updateSettings({ openingCashKRW: value });
    close();
  };

  // On: rates refresh from now on, and they value dollar holdings again over a rate typed before (autoFxSince).
  // Off: no rate request at all; the last rates stay with their day.
  const toggleFx = (next: boolean) => updateSettings(next ? { autoFx: true, autoFxSince: new Date().toISOString() } : { autoFx: false });

  const toggleLock = async (next: boolean) => {
    setLockMessage(null);
    if (!next) return disableLock();
    setLockBusy(true);
    const result = await enableLock();
    setLockBusy(false);
    if (result !== 'success') {
      const message = result === 'unavailable' ? ko.settings.appLockUnavailable : ko.lock.failed;
      setLockMessage(message);
      AccessibilityInfo.announceForAccessibility(message);
    }
  };

  const onSample = async () => {
    if (await confirmAsync(withSync(ko.settings.loadSampleConfirm), ko.settings.loadSample)) {
      loadSample(today());
      close();
    }
  };
  const onClear = async () => {
    if (await confirmAsync(withSync(ko.settings.clearAllConfirm), ko.common.delete)) {
      clearAll();
      close();
    }
  };

  return (
    <Sheet title={ko.settings.title} onClose={close} footer={<Button label={ko.common.save} onPress={save} style={SHEET_ACTION} />}>
      {dropped > 0 ? <Alert variant="destructive" description={ko.settings.dropped(dropped)} /> : null}
      <Field
        label={ko.settings.openingCash}
        value={cash}
        onChangeText={(t) => (setCash(t), setCashError(null))}
        format="amount"
        suffix={ko.common.won}
        size="lg"
        placeholder="0"
        description={ko.settings.openingCashHint}
        error={cashError}
      />
      <Separator />
      {CAN.fetchFx && facts.fx ? (
        <>
          <Section title={ko.settings.fx} level={2}>
            <Switch
              label={ko.settings.autoFx}
              description={ko.settings.autoFxHint(facts.fx.name)}
              checked={settings.autoFx}
              onChange={toggleFx}
            />
          </Section>
          <Separator />
        </>
      ) : null}
      <Section title={ko.settings.security} level={2}>
        {LOCK_SUPPORTED ? (
          <Switch
            label={ko.settings.appLock}
            description={ko.settings.appLockHint}
            checked={settings.appLock}
            disabled={lockBusy}
            onChange={(next) => void toggleLock(next)}
          />
        ) : null}
        {lockMessage ? <Alert icon={Lock} description={lockMessage} live="assertive" /> : null}
        <Text tone="muted-foreground">
          {!isEncryptedAtRest ? ko.settings.notEncryptedWeb : syncing ? ko.settings.encryptedSyncing : ko.settings.encrypted}
        </Text>
        <Alert
          icon={ShieldCheck}
          description={ko.settings.about(facts, autoFxOn(settings, CAN.fetchFx), syncing)}
          action={<TextLink href="/legal/privacy" label={ko.legal.titles.privacy} />}
        />
      </Section>
      <Separator />
      {syncController ? (
        <>
          <Section title={ko.sync.title} description={ko.sync.settingsHint} level={2}>
            <Button
              label={ko.sync.title}
              icon={Cloud}
              variant="outline"
              hint={
                syncState.phase === 'ready' || syncState.phase === 'needsKey'
                  ? ko.sync.account.signedInAs(syncState.account.email)
                  : undefined
              }
              onPress={() => router.push('/sync')}
            />
          </Section>
          <Separator />
        </>
      ) : null}
      <Section title={ko.settings.recording} description={ko.settings.recordingHint} level={2}>
        <Button label={ko.manage.open} icon={Tags} variant="outline" onPress={() => router.push('/manage')} />
      </Section>
      <Separator />
      <Section title={ko.settings.data} level={2}>
        <Button
          label={ko.settings.backup}
          icon={Archive}
          variant="outline"
          hint={ko.settings.backupHint}
          onPress={() => router.push('/backup')}
        />
        <Button label={ko.settings.loadSample} icon={Database} variant="outline" onPress={onSample} />
        <Button label={ko.settings.clearAll} icon={Trash2} variant="destructive" onPress={onClear} />
      </Section>
      <Separator />
      <Section title={ko.settings.info} description={ko.settings.infoHint} level={2}>
        <Button label={ko.settings.infoOpen} icon={Info} variant="outline" onPress={() => router.push('/about')} />
      </Section>
    </Sheet>
  );
}
