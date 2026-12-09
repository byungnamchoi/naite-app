import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { claimAnnouncement, dismissToast, useToast } from '@/store/toast';
import { ko } from '@/strings/ko';

import { Button } from './button';
import { Text } from './text';
import { radius, space } from './tokens';
import { useColors } from './use-theme';

/** Long enough to reach the button; longer with a screen reader, which must first move there. */
const SHOW_MS = 6000;
const SHOW_MS_SCREEN_READER = 15000;

/**
 * Shows the current toast (store/toast.ts) with its action, e.g. "기록을 지웠어요. [되돌리기]".
 * Every Screen and Sheet hosts one; only the focused screen's host shows it, so there is
 * one live region with the message at a time. It stays while focus is on its button.
 */
export function ToastHost({ style }: { style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const focused = useIsFocused();
  const toast = useToast((s) => s.toast);
  const [holding, setHolding] = useState(false);
  const shown = focused ? toast : null;

  useEffect(() => {
    if (!shown || holding) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void AccessibilityInfo.isScreenReaderEnabled().then((sr) => {
      timer = setTimeout(() => dismissToast(shown.id), sr ? SHOW_MS_SCREEN_READER : SHOW_MS);
    });
    // Web announces through the live region; native needs to be told.
    if (Platform.OS !== 'web' && claimAnnouncement(shown.id)) {
      AccessibilityInfo.announceForAccessibility(shown.action ? `${shown.message} ${shown.action.label}` : shown.message);
    }
    return () => clearTimeout(timer);
  }, [shown, holding]);

  return (
    <View role="status" aria-live="polite" aria-label={ko.toast.region} pointerEvents="box-none" style={style}>
      {shown ? (
        <View style={[styles.toast, { backgroundColor: colors.primary }]}>
          <Text tone="primary-foreground" style={styles.message}>
            {shown.message}
          </Text>
          {shown.action ? (
            <View onFocus={() => setHolding(true)} onBlur={() => setHolding(false)}>
              <Button
                label={shown.action.label}
                variant="secondary"
                size="sm"
                onPress={() => {
                  shown.action?.run();
                  dismissToast(shown.id);
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[2],
    paddingLeft: space[4],
    paddingRight: space[2],
    borderRadius: radius.lg,
  },
  message: { flex: 1, minWidth: 160 },
});
