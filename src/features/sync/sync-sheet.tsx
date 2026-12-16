import { CircleAlert, MonitorSmartphone, ShieldCheck, UserRound } from 'lucide-react-native';
import { Platform } from 'react-native';

import type { SyncController } from '@/store/sync-controller';
import { useSyncState } from '@/store/sync';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Separator } from '@/ui/separator';
import { Sheet } from '@/ui/sheet';
import { Text } from '@/ui/text';

import { AccountSection } from './account-section';
import { KeySection } from './key-section';
import { ManageSections, StatusSection } from './ready-sections';

const t = ko.sync;

/** 기기 간 동기화: opened from 설정, only in a build that has sync. */
export function SyncSheet({ sync, close }: { sync: SyncController; close: () => void }) {
  const state = useSyncState();
  return (
    <Sheet title={t.title} onClose={close}>
      <Alert icon={ShieldCheck} description={t.intro} />
      {/* SecureStore has no web build: the session and the data key sit in localStorage there. */}
      {Platform.OS === 'web' ? <Alert icon={MonitorSmartphone} description={t.webStorage} /> : null}
      {state.phase === 'starting' ? (
        <Text tone="muted-foreground" role="status">
          {t.starting}
        </Text>
      ) : state.phase === 'signedOut' ? (
        <>
          {state.ended ? <Alert variant="destructive" icon={CircleAlert} description={t.ended} live="assertive" /> : null}
          <AccountSection sync={sync} />
        </>
      ) : (
        <>
          <Alert icon={UserRound} description={t.account.signedInAs(state.account.email)} />
          {state.phase === 'needsKey' ? (
            <>
              <KeySection sync={sync} need={state.need} />
              <Separator />
              <Button label={t.signOut.keep} variant="outline" onPress={() => void sync.signOut(true)} />
            </>
          ) : (
            <>
              <StatusSection sync={sync} state={state} />
              <Separator />
              <ManageSections sync={sync} email={state.account.email} />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
