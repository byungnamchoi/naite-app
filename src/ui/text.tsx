import type { ComponentRef, Ref } from 'react';
import type { TextProps as RNTextProps } from 'react-native';
import { StyleSheet, Text as RNText } from 'react-native';

import type { ColorToken, TextSize } from './tokens';
import { text, TRACKING_TIGHT } from './tokens';
import { useColors } from './use-theme';

const WEIGHTS = { normal: '400', medium: '500', semibold: '600', bold: '700' } as const;

export type TextProps = RNTextProps & {
  ref?: Ref<ComponentRef<typeof RNText>>;
  size?: TextSize;
  weight?: keyof typeof WEIGHTS;
  tone?: ColorToken;
  /** Tabular figures, for any number that may sit above another. */
  tabular?: boolean;
  tight?: boolean;
  align?: 'left' | 'center' | 'right';
};

/** Body text. Defaults to shadcn's `text-sm text-foreground`. Scales with the system font size. */
export function Text({ size = 'sm', weight = 'normal', tone = 'foreground', tabular, tight, align, style, ...rest }: TextProps) {
  const colors = useColors();
  return (
    <RNText
      {...rest}
      style={[
        text[size],
        { fontWeight: WEIGHTS[weight], color: colors[tone], textAlign: align },
        tabular && styles.tabular,
        tight && styles.tight,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  tight: { letterSpacing: TRACKING_TIGHT },
});
