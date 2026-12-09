import { router, usePathname } from 'expo-router';
import { FlaskConical, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ledgerHasData, startSample, useGuide } from '@/store/onboarding';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { MAX_CONTENT_WIDTH, space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';
import { useColors } from '@/ui/use-theme';

// Closed stays closed until the tab or window closes; a new visit shows the notice again.
const CLOSED_KEY = 'naite-demo-notice-closed';

function closedThisSession(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberClosed() {
  try {
    globalThis.sessionStorage?.setItem(CLOSED_KEY, '1');
  } catch {
    // Storage refused (private mode): the notice is closed for this page view only.
  }
}

/**
 * Web demo only (DEMO, src/config/demo.ts): what a visitor must know before typing anything,
 * that records stay in this browser, unencrypted, and go with its site data. With nothing
 * recorded yet it offers the sample data, except on 홈 while the first-run guide (which offers
 * the same button) is showing. `onLeave` takes focus when the notice's own button
 * goes away (closed, or sample data loaded).
 */
export function DemoNotice({ onLeave }: { onLeave: () => void }) {
  const colors = useColors();
  const empty = useLedger((s) => !ledgerHasData(s));
  const guiding = useGuide((s) => s.step !== 'done');
  const onHome = usePathname() === '/';
  const guideOnScreen = guiding && onHome;
  const [closed, setClosed] = useState(closedThisSession);
  if (closed) return null;

  const close = () => {
    rememberClosed();
    setClosed(true);
    onLeave();
  };
  const sample = () => {
    startSample();
    router.navigate('/');
    onLeave();
  };

  return (
    <View
      role="region"
      aria-label={ko.demo.label}
      style={[styles.strip, { backgroundColor: colors.muted, borderBottomColor: colors.border }]}>
      <View style={styles.inner}>
        <View style={styles.icon}>
          <Icon as={FlaskConical} size={18} />
        </View>
        <View style={styles.text}>
          <Text weight="semibold">{ko.demo.title}</Text>
          <Text {...KEEP_WORDS}>{ko.demo.body}</Text>
          {empty && !guideOnScreen ? (
            <Button label={ko.guide.sample} variant="outline" size="sm" onPress={sample} style={styles.action} />
          ) : null}
        </View>
        <Button label={ko.demo.close} icon={X} variant="ghost" size="icon" onPress={close} style={styles.close} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { borderBottomWidth: 1 },
  inner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingLeft: space[4],
    paddingRight: space[1],
    paddingVertical: space[2],
  },
  icon: { paddingTop: space[1] + 1 },
  text: { flex: 1, gap: space[0.5], paddingTop: space[1] },
  action: { alignSelf: 'flex-start', marginTop: space[1] },
  // The 44pt close target sits in the corner; its glyph lines up with the title.
  close: { marginTop: -space[1] },
});
