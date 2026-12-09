import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** The OS "reduce motion" setting (iOS, Android, and prefers-reduced-motion on web). */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}
