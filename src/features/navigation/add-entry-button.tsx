import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ko } from '@/strings/ko';
import { showBottomBar, useBottomBar } from '@/ui/bottom-bar';
import { HIDDEN_GLYPH } from '@/ui/icon';
import { FAB, MAX_CONTENT_WIDTH, radius, space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

const GAP = space[3];
/** How long it takes to slide away or back, with the web tab bar (global.css). */
const HIDE_MS = 200;
/** How far down it slides: its own height and the gap, to the tab bar's top. */
const AWAY = FAB.size + GAP;

/** What the button covers above the tab bar: itself and the gap under it. Tab screens add it to their bottom clearance. */
export const ADD_ENTRY_CLEARANCE = FAB.size + GAP;

/** Native: the on-screen keyboard is up. On Android the window shrinks with it and the button would ride up over the field. */
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return shown;
}

/**
 * Native: slides down and fades while the page is scrolled down (useBottomBar's `hidden`),
 * on the UI thread. Web does the same in CSS, in step with the tab bar (global.css).
 */
function useHideStyle() {
  const hidden = useBottomBar((s) => s.hidden);
  const shown = useSharedValue(1);
  useEffect(() => {
    shown.value = withTiming(hidden ? 0 : 1, { duration: HIDE_MS });
  }, [hidden, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * AWAY }] }));
  return { hidden, style: Platform.OS === 'web' ? hidden && styles.away : style };
}

/**
 * The one 기록 추가, the same on every platform: a round + at the bottom right of each tab screen,
 * `bottom` (the top of the tab bar) plus a small gap up, on the right edge of the centred content
 * column. Opens a new entry of the last used kind, dated today. Tab screens draw it, so sheets,
 * which cover the tabs, and other routes never show it. Fixed size, so screens know its
 * clearance without measuring; its name is 기록 추가 (with a tooltip on web). Scrolling down the
 * page hides it with the tab bar; it stays in the accessibility tree, and keyboard focus brings it back.
 */
export function AddEntryButton({ bottom }: { bottom: number }) {
  const colors = useColors();
  const keyboard = useKeyboardShown();
  const { hidden, style } = useHideStyle();
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  // react-native-web drops `title`, so the pointer tooltip is set on the element.
  useLayoutEffect(() => {
    if (Platform.OS === 'web') (ref.current as unknown as HTMLElement | null)?.setAttribute('title', ko.ledger.add);
  });
  if (keyboard) return null;
  // pointerEvents as a prop: on web the animated view ignored it as a style, and the full-width layer blocked the page under it.
  return (
    <Animated.View id="naite-add-entry" pointerEvents="box-none" style={[styles.layer, { bottom: bottom + GAP }, style]}>
      <View style={styles.column}>
        <Pressable
          ref={ref}
          role="button"
          aria-label={ko.ledger.add}
          onFocus={() => showBottomBar()}
          onPress={() => router.push('/entry')}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.primary, boxShadow: FAB.shadow, opacity: pressed ? 0.8 : 1 },
            hidden && styles.inert,
          ]}>
          <Plus size={FAB.icon} color={colors['primary-foreground']} strokeWidth={2.25} {...HIDDEN_GLYPH} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, paddingHorizontal: space[4], alignItems: 'flex-end', pointerEvents: 'box-none' },
  away: { opacity: 0, transform: [{ translateY: AWAY }] },
  inert: { pointerEvents: 'none' },
  button: { width: FAB.size, height: FAB.size, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
