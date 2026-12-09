// A wait shown with the 나이테 mark drawing itself: rings from the pith outward, one after
// another, about 1.2 s, then held, faded and drawn again while the wait lasts.
//
// It never holds anything up: it renders only while its parent is still waiting, and stays
// blank for a moment first, so a wait that ends quickly flashes nothing and announces nothing.
// Once shown, "불러오는 중" is announced politely once; the drawing is hidden from assistive tech.
// With reduce motion on, the finished mark stands still.

import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { MarkRing } from '@/lib/naite-mark';
import { markGeometry } from '@/lib/naite-mark';
import { ko } from '@/strings/ko';

import { NaiteMark } from './naite-mark';
import { Text } from './text';
import { space } from './tokens';
import { useReduceMotion } from './use-reduce-motion';
import { useColors } from './use-theme';

/** How long a wait may last before anything appears. */
const GRACE_MS = 250;
/** Pith to bark. */
const DRAW_MS = 1200;
/** One ring's stroke; the next starts before it ends. */
const RING_MS = 360;
const HOLD_MS = 700;
const FADE_MS = 300;
const CYCLE_MS = DRAW_MS + HOLD_MS + FADE_MS;
const PITH_MS = 150;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  size?: number;
  /** What is being waited for, announced and shown under the mark. */
  label?: string;
  /** Fill the screen on the background color (the app's first load). */
  fill?: boolean;
};

export function Loader({ size = 96, label = ko.loader.loading, fill = false }: Props) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShown(true), GRACE_MS);
    return () => clearTimeout(t);
  }, []);
  // Web announces through the status region below; native has no live region on iOS.
  useEffect(() => {
    if (shown && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(label);
  }, [shown, label]);

  return (
    <View style={[styles.box, fill && [styles.fill, { backgroundColor: colors.background }]]}>
      {!shown ? (
        <View style={{ width: size, height: size }} />
      ) : reduceMotion ? (
        <NaiteMark size={size} />
      ) : (
        <DrawingMark size={size} color={colors.foreground} />
      )}
      <Text role="status" aria-live="polite" tone="muted-foreground" style={!shown && styles.hidden}>
        {shown ? label : ''}
      </Text>
    </View>
  );
}

function DrawingMark({ size, color }: { size: number; color: string }) {
  const g = markGeometry(size);
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(CYCLE_MS, { duration: CYCLE_MS, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(t);
  }, [t]);
  const fade = useAnimatedStyle(() => {
    const out = t.get() - DRAW_MS - HOLD_MS;
    return { opacity: out > 0 ? Math.max(0, 1 - out / FADE_MS) : 1 };
  });
  const pith = useAnimatedProps(() => ({ opacity: Math.min(1, t.get() / PITH_MS) }));
  const step = g.rings.length > 1 ? (DRAW_MS - RING_MS) / (g.rings.length - 1) : 0;

  return (
    <Animated.View style={[{ width: size, height: size }, fade]} aria-hidden>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <AnimatedCircle cx={g.pith.cx} cy={g.pith.cy} r={g.pith.r} fill={color} animatedProps={pith} />
        {g.rings.map((ring, i) => (
          <DrawnRing key={ring.d} ring={ring} start={i * step} t={t} color={color} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** One ring, drawn in by sliding its dash from fully hidden to fully shown. */
function DrawnRing({ ring, start, t, color }: { ring: MarkRing; start: number; t: SharedValue<number>; color: string }) {
  const { length } = ring;
  const props = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (t.get() - start) / RING_MS));
    const eased = 1 - (1 - p) * (1 - p);
    return { strokeDashoffset: length * (1 - eased) };
  });
  return (
    <AnimatedPath
      d={ring.d}
      fill="none"
      stroke={color}
      strokeWidth={ring.strokeWidth}
      strokeLinejoin="round"
      strokeDasharray={[length, length]}
      strokeDashoffset={length}
      animatedProps={props}
    />
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: space[3] },
  fill: { flex: 1 },
  hidden: { opacity: 0 },
});
