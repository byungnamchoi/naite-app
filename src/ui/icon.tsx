import type { LucideIcon } from 'lucide-react-native';
import { useWindowDimensions } from 'react-native';

import type { ColorToken } from './tokens';
import { useColors } from './use-theme';

/** Decorative Lucide icon: hidden from assistive tech. Name the control that holds it instead. */
export function Icon({ as: Glyph, size = 16, tone = 'foreground' }: { as: LucideIcon; size?: number; tone?: ColorToken }) {
  const colors = useColors();
  // Grows with the system text size, as SF Symbols do, so icons that carry meaning stay visible.
  const { fontScale } = useWindowDimensions();
  return (
    <Glyph
      size={Math.round(size * Math.min(Math.max(fontScale, 1), 2))}
      color={colors[tone]}
      strokeWidth={2}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
