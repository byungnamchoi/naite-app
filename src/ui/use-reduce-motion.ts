import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** An OS accessibility setting and the event that reports its changes. */
function useSetting(read: () => Promise<boolean>, change: 'reduceMotionChanged' | 'screenReaderChanged'): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    read()
      .then(setOn)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener(change, setOn);
    return () => sub.remove();
  }, [read, change]);
  return on;
}

const readReduceMotion = () => AccessibilityInfo.isReduceMotionEnabled();
// react-native-web answers true whatever runs, so the web reads false: it cannot tell.
const readScreenReader = () => (Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled());

/** The OS "reduce motion" setting (iOS, Android, and prefers-reduced-motion on web). */
export const useReduceMotion = () => useSetting(readReduceMotion, 'reduceMotionChanged');

/** A screen reader is running (VoiceOver, TalkBack). Always false on web. */
export const useScreenReader = () => useSetting(readScreenReader, 'screenReaderChanged');
