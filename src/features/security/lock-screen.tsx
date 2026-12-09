import { Lock } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, StyleSheet, Text as RNText, View } from 'react-native';

import { unlock } from '@/store/lock';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Heading } from '@/ui/heading';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { radius, space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

/** Opaque cover shown while locked. VoiceOver is confined to it (accessibilityViewIsModal). */
export function LockScreen({ busy }: { busy: boolean }) {
  const colors = useColors();
  const heading = useRef<ComponentRef<typeof RNText>>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = findNodeHandle(heading.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);

  const onUnlock = async () => {
    setFailed((await unlock()) === 'failed');
  };

  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: colors.background }]}>
      <View style={[styles.icon, { backgroundColor: colors.muted }]}>
        <Icon as={Lock} size={24} />
      </View>
      <Heading level={1} size="xl" align="center" ref={heading}>
        {ko.lock.title}
      </Heading>
      <Text tone="muted-foreground" align="center">
        {ko.lock.body}
      </Text>
      {failed ? <Alert variant="destructive" description={ko.lock.failed} live="assertive" /> : null}
      <Button label={ko.lock.unlock} size="lg" onPress={onUnlock} disabled={busy} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[8] },
  icon: { width: 56, height: 56, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: space[2] },
  button: { alignSelf: 'stretch', marginTop: space[4] },
});
