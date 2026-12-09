import type { ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import type { Pressable } from 'react-native';
import { AccessibilityInfo, Platform } from 'react-native';

type El = ComponentRef<typeof Pressable>;

/**
 * Moves focus to an element that is not rendered yet (an option just created, or a row
 * just moved): `focusLater(key)`, and the element registers itself through `register`.
 * The change that creates it re-renders, and the focus lands after that commit.
 * Native screen readers also hear `message`.
 */
export function useFocusLater<K extends string>() {
  const els = useRef(new Map<K, El | null>());
  const pending = useRef<{ key: K; message?: string } | null>(null);

  useEffect(() => {
    const p = pending.current;
    const el = p && els.current.get(p.key);
    if (!p || !el) return;
    pending.current = null;
    el.focus();
    if (p.message && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(p.message);
  });

  return {
    register: (key: K, el: El | null) => void els.current.set(key, el),
    focusLater: (key: K, message?: string) => {
      pending.current = { key, message };
    },
  };
}
