import type { TextProps } from './text';
import { Text } from './text';
import type { TextSize } from './tokens';

const SIZE: Record<1 | 2 | 3, TextSize> = { 1: '2xl', 2: 'base', 3: 'sm' };

/**
 * A real heading: `role="heading"` + `aria-level` become <h1>–<h3> on web and
 * a header trait on iOS/Android. One level 1 per screen; never skip a level.
 */
export function Heading({ level, size, ...rest }: Omit<TextProps, 'role'> & { level: 1 | 2 | 3 }) {
  return <Text role="heading" aria-level={level} size={size ?? SIZE[level]} weight="semibold" tight {...rest} />;
}
