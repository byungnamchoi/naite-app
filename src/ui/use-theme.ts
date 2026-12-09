import { useColorScheme } from 'react-native';

import type { ColorToken, Colors, Series } from './tokens';
import { SERIES, themes } from './tokens';

export function useTheme(): { colors: Colors; scheme: 'light' | 'dark' } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: themes[scheme], scheme };
}

export const useColors = () => useTheme().colors;

/** Resolved chart series colors for the current theme. */
export function useSeriesColors(): Record<Series, string> {
  const { colors, scheme } = useTheme();
  const slots = SERIES[scheme];
  return {
    income: colors[slots.income],
    expense: colors[slots.expense],
    invest: colors[slots.invest],
    projection: colors[slots.projection],
  };
}

/** Gain/loss token for a signed amount. Pair it with an arrow or sign: never color alone. */
export const deltaTone = (n: number): Extract<ColorToken, 'gain' | 'loss' | 'muted-foreground'> =>
  n > 0.5 ? 'gain' : n < -0.5 ? 'loss' : 'muted-foreground';
