// The 나이테 mark (src/lib/naite-mark.ts) as a static drawing at any size.

import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { MarkDetail } from '@/lib/naite-mark';
import { markGeometry } from '@/lib/naite-mark';

import type { ColorToken } from './tokens';
import { useColors } from './use-theme';

type Props = {
  /** Width and height in points. The drawing switches to its bolder form below 96. */
  size?: number;
  tone?: ColorToken;
  detail?: MarkDetail;
  /** Decorative (hidden from assistive tech) unless given a name, then an image with that name. */
  label?: string;
};

export function NaiteMark({ size = 48, tone = 'foreground', detail, label }: Props) {
  const colors = useColors();
  const g = markGeometry(size, { detail });
  const color = colors[tone];
  // aria-hidden hides the drawing on every platform (VoiceOver, TalkBack and the web).
  const a11y = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return (
    <View style={{ width: size, height: size }} {...a11y}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {g.rings.map((ring) => (
          <Path key={ring.d} d={ring.d} fill="none" stroke={color} strokeWidth={ring.strokeWidth} strokeLinejoin="round" />
        ))}
        <Circle cx={g.pith.cx} cy={g.pith.cy} r={g.pith.r} fill={color} />
      </Svg>
    </View>
  );
}
