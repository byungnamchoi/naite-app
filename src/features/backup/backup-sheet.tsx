import { CalendarCheck, CloudOff } from 'lucide-react-native';
import { useState } from 'react';

import { toISODate } from '@/domain/dates';
import { formatYmd } from '@/lib/format';
import { useBackupStatus } from '@/store/backup';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Separator } from '@/ui/separator';
import { Sheet } from '@/ui/sheet';

import { BackupFileSection } from './backup-file-section';
import { ExportSection } from './export-section';
import { RestoreSection } from './restore-section';

/** 백업·내보내기: opened from 설정. One task runs at a time; the others wait. */
export function BackupSheet({ close }: { close: () => void }) {
  const lastBackupAt = useBackupStatus((s) => s.lastBackupAt);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title={ko.backup.title} onClose={close}>
      {lastBackupAt ? (
        <Alert icon={CalendarCheck} description={ko.backup.lastBackup(formatYmd(toISODate(new Date(lastBackupAt))))} />
      ) : (
        <Alert icon={CloudOff} description={ko.backup.never} />
      )}
      <BackupFileSection busy={busy} setBusy={setBusy} />
      <Separator />
      <RestoreSection busy={busy} setBusy={setBusy} />
      <Separator />
      <ExportSection busy={busy} setBusy={setBusy} />
    </Sheet>
  );
}
