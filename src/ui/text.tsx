import type { ComponentRef, Ref } from 'react';
import type { TextProps as RNTextProps, TextStyle } from 'react-native';
import { Platform, StyleSheet, Text as RNText } from 'react-native';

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

/**
 * Body text. Defaults to shadcn's `text-sm text-foreground`. Scales with the system font size.
 * Korean wraps between words ("매수를", not "매수/를") at every size: the hangul-word strategy on
 * iOS, word-break: keep-all on web (a word wider than the line still breaks, so nothing clips).
 */
export function Text({ size = 'sm', weight = 'normal', tone = 'foreground', tabular, tight, align, style, ...rest }: TextProps) {
  const colors = useColors();
  return (
    <RNText
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[
        keepWords,
        text[size],
        { fontWeight: WEIGHTS[weight], color: colors[tone], textAlign: align },
        tabular && styles.tabular,
        tight && styles.tight,
        style,
      ]}
    />
  );
}

const keepWords = Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as TextStyle) : null;

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  tight: { letterSpacing: TRACKING_TIGHT },
});
