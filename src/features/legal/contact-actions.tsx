import * as Clipboard from 'expo-clipboard';
import { CircleAlert, Copy, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { AccessibilityInfo, Linking, Platform, StyleSheet, View } from 'react-native';

import { LEGAL } from '@/config/legal';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { contactHref } from './env';

type Status = { message: string; failed: boolean } | null;

/**
 * 메일 보내기 opens the mail app with a subject and a body that holds only the app version and
 * platform (web: a real mailto: link). 주소 복사 copies the address. Either one that cannot
 * work says so and points to the other, and the address is always on screen to read or select.
 */
export function ContactActions() {
  const [status, setStatusState] = useState<Status>(null);
  const href = contactHref();
  const setStatus = (next: Status) => {
    setStatusState(next);
    // Web reads the live region below; native has to be told.
    if (next && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(next.message);
  };

  const send = async () => {
    setStatus(null);
    try {
      await Linking.openURL(href);
    } catch {
      setStatus({ message: ko.contact.noMailApp, failed: true });
    }
  };
  const copy = async () => {
    let ok = false;
    try {
      ok = await Clipboard.setStringAsync(LEGAL.contactEmail);
    } catch {
      ok = false;
    }
    setStatus(ok ? { message: ko.contact.copied, failed: false } : { message: ko.contact.copyFailed, failed: true });
  };

  return (
    <View style={styles.wrap}>
      <Text>{ko.contact.body}</Text>
      <View style={styles.address}>
        <Text size="xs" tone="muted-foreground">
          {ko.contact.address}
        </Text>
        <Text size="lg" weight="semibold" selectable>
          {LEGAL.contactEmail}
        </Text>
      </View>
      <View style={styles.buttons}>
        <Button label={ko.contact.send} icon={Mail} href={href} onPress={() => void send()} style={styles.grow} />
        <Button label={ko.contact.copy} icon={Copy} variant="outline" onPress={() => void copy()} style={styles.grow} />
      </View>
      {/* Always mounted, so a message that appears in it is announced politely. */}
      <View role="status" aria-live="polite">
        {status ? <Alert icon={status.failed ? CircleAlert : undefined} description={status.message} /> : null}
      </View>
      <Text size="xs" tone="muted-foreground">
        {ko.contact.note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  address: { gap: space[0.5] },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  grow: { flexGrow: 1, flexBasis: 140 },
});
