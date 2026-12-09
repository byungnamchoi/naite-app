import * as ScreenCapture from 'expo-screen-capture';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { isLocked } from '@/domain/lock';
import { unlock, useLock } from '@/store/lock';

import { LockScreen } from './lock-screen';
import { PrivacyCover } from './privacy-cover';

const NATIVE = Platform.OS !== 'web';

/**
 * Wraps the app. Covers content whenever the app is not active (app switcher
 * snapshot), locks on background, and prompts once per return to the app.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const lockState = useLock((s) => s.state);
  const [appState, setAppState] = useState<AppStateStatus>(() => (AppState.currentState ?? 'active') as AppStateStatus);
  const prompted = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'ios') ScreenCapture.enableAppSwitcherProtectionAsync(0.9).catch(() => undefined);
    const sub = AppState.addEventListener('change', (next) => {
      setAppState(next);
      if (next === 'background') {
        const { state, send } = useLock.getState();
        send('background');
        if (state === 'unlocked') {
          prompted.current = false;
          // Modals present above this view; close them so the lock screen is on top.
          if (router.canDismiss()) router.dismissAll();
        }
      }
    });
    return () => sub.remove();
  }, []);

  // Ask once per cold start or return; after a failure the user taps the button.
  useEffect(() => {
    if (lockState === 'locked' && appState === 'active' && !prompted.current) {
      prompted.current = true;
      void unlock();
    }
  }, [lockState, appState]);

  const locked = isLocked(lockState);
  const covered = NATIVE && appState !== 'active';
  const hidden = locked || covered;
  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        aria-hidden={hidden}
        importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={hidden}>
        {children}
      </View>
      {locked ? <LockScreen busy={lockState === 'authenticating'} /> : null}
      {covered && !locked ? <PrivacyCover /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
