import type { LucideIcon } from 'lucide-react-native';
import { Platform, useWindowDimensions } from 'react-native';

import type { ColorToken } from './tokens';
import { useColors } from './use-theme';

/**
 * Hides an SVG drawing (a Lucide glyph) from assistive tech. react-native-svg hands its props
 * to the DOM on web, where only aria-hidden is an attribute (the native props made React warn);
 * on iOS and Android the native SVG view reads the native props.
 */
export const HIDDEN_GLYPH =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);

/** Decorative Lucide icon: hidden from assistive tech. Name the control that holds it instead. */
export function Icon({ as: Glyph, size = 16, tone = 'foreground' }: { as: LucideIcon; size?: number; tone?: ColorToken }) {
  const colors = useColors();
  // Grows with the system text size, as SF Symbols do, so icons that carry meaning stay visible.
  const { fontScale } = useWindowDimensions();
  return <Glyph size={Math.round(size * Math.min(Math.max(fontScale, 1), 2))} color={colors[tone]} strokeWidth={2} {...HIDDEN_GLYPH} />;
}
