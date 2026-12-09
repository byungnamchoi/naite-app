import type { DimensionValue } from 'react-native';
import { View } from 'react-native';

import { radius } from './tokens';
import { useColors } from './use-theme';

/** shadcn Skeleton without the pulse, so it is calm under reduce-motion too. Hidden from assistive tech. */
export function Skeleton({ width = '100%', height = 16 }: { width?: DimensionValue; height?: DimensionValue }) {
  const colors = useColors();
  return <View aria-hidden style={{ width, height, borderRadius: radius.md, backgroundColor: colors.muted }} />;
}
