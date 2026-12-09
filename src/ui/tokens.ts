// Design tokens: the only place colors, radii, spacing and type are defined.
//
// Color names mirror shadcn/ui's CSS variables exactly (`--muted-foreground` is
// `colors['muted-foreground']`). Values are the shadcn "neutral" theme converted
// from oklch by scripts/shadcn-tokens.mjs, with three AA fixes marked "AA:".
// tokens.test.ts enforces the contrast rules for every text/surface pair.

import type { TagColor } from '@/domain/types';

const light = {
  background: '#FFFFFF',
  foreground: '#0A0A0A',
  card: '#FFFFFF',
  'card-foreground': '#0A0A0A',
  popover: '#FFFFFF',
  'popover-foreground': '#0A0A0A',
  primary: '#171717',
  'primary-foreground': '#FAFAFA',
  secondary: '#F5F5F5',
  'secondary-foreground': '#171717',
  muted: '#F5F5F5',
  // AA: shadcn #737373 is 4.35:1 on `muted`.
  'muted-foreground': '#6B6B6B',
  accent: '#F5F5F5',
  'accent-foreground': '#171717',
  destructive: '#E7000B',
  // shadcn v3 name; v4 dropped it. Label color on a filled destructive button.
  'destructive-foreground': '#FAFAFA',
  border: '#E5E5E5',
  input: '#E5E5E5',
  // AA: shadcn #A1A1A1 is 2.58:1 on white; a focus ring needs 3:1.
  ring: '#737373',
  'chart-1': '#F54900',
  'chart-2': '#009689',
  'chart-3': '#104E64',
  'chart-4': '#FFB900',
  'chart-5': '#FE9A00',
  // App-specific (Korean convention: gains red, losses blue). Tailwind red-700 / blue-700.
  gain: '#C10007',
  loss: '#1447E6',
  overlay: 'rgba(0,0,0,0.5)',
};

export type ColorToken = keyof typeof light;
export type Colors = Record<ColorToken, string>;

const dark: Colors = {
  background: '#0A0A0A',
  foreground: '#FAFAFA',
  card: '#171717',
  'card-foreground': '#FAFAFA',
  popover: '#171717',
  'popover-foreground': '#FAFAFA',
  primary: '#E5E5E5',
  'primary-foreground': '#171717',
  secondary: '#262626',
  'secondary-foreground': '#FAFAFA',
  muted: '#262626',
  'muted-foreground': '#A1A1A1',
  accent: '#262626',
  'accent-foreground': '#FAFAFA',
  destructive: '#FF6467',
  'destructive-foreground': '#0A0A0A',
  border: 'rgba(255,255,255,0.10)',
  input: 'rgba(255,255,255,0.15)',
  ring: '#737373',
  'chart-1': '#1447E6',
  'chart-2': '#00BC7D',
  'chart-3': '#FE9A00',
  'chart-4': '#AD46FF',
  'chart-5': '#FF2056',
  // Tailwind red-400 / blue-400.
  gain: '#FF6467',
  loss: '#51A2FF',
  overlay: 'rgba(0,0,0,0.7)',
};

export const themes = { light, dark } as const;

/** Text color → the surfaces it may sit on. Each pair must reach 4.5:1 (tested). */
export const TEXT_ON: Partial<Record<ColorToken, ColorToken[]>> = {
  foreground: ['background', 'card', 'muted'],
  'card-foreground': ['card'],
  'popover-foreground': ['popover'],
  'primary-foreground': ['primary'],
  'secondary-foreground': ['secondary'],
  'accent-foreground': ['accent'],
  'muted-foreground': ['background', 'card', 'muted'],
  destructive: ['background', 'card'],
  'destructive-foreground': ['destructive'],
  gain: ['background', 'card', 'muted'],
  loss: ['background', 'card', 'muted'],
};

export type Series = 'income' | 'expense' | 'invest' | 'projection';

/**
 * Chart series by meaning. shadcn's chart-N slots change hue between themes
 * (chart-1 is orange in light, blue in dark), so each theme picks the slot that
 * keeps the entity's hue: income green, expense orange, investing blue.
 */
export const SERIES: Record<'light' | 'dark', Record<Series, ColorToken>> = {
  light: { income: 'chart-2', expense: 'chart-1', invest: 'chart-3', projection: 'chart-2' },
  dark: { income: 'chart-2', expense: 'chart-3', invest: 'chart-1', projection: 'chart-2' },
};

/**
 * Tag chips: background and text per palette key, Tailwind 100/800 in light and
 * 950/200 in dark. The name is always written on the chip, so color is never the
 * only cue. tokens.test.ts checks every pair for 4.5:1.
 */
export const TAG_COLORS: Record<'light' | 'dark', Record<TagColor, { bg: string; fg: string }>> = {
  light: {
    gray: { bg: '#F5F5F5', fg: '#262626' },
    red: { bg: '#FEE2E2', fg: '#991B1B' },
    orange: { bg: '#FFEDD5', fg: '#9A3412' },
    amber: { bg: '#FEF3C7', fg: '#92400E' },
    green: { bg: '#DCFCE7', fg: '#166534' },
    teal: { bg: '#CCFBF1', fg: '#115E59' },
    blue: { bg: '#DBEAFE', fg: '#1E40AF' },
    violet: { bg: '#EDE9FE', fg: '#5B21B6' },
    pink: { bg: '#FCE7F3', fg: '#9D174D' },
  },
  dark: {
    gray: { bg: '#262626', fg: '#E5E5E5' },
    red: { bg: '#450A0A', fg: '#FECACA' },
    orange: { bg: '#431407', fg: '#FED7AA' },
    amber: { bg: '#451A03', fg: '#FDE68A' },
    green: { bg: '#052E16', fg: '#BBF7D0' },
    teal: { bg: '#042F2E', fg: '#99F6E4' },
    blue: { bg: '#172554', fg: '#BFDBFE' },
    violet: { bg: '#2E1065', fg: '#DDD6FE' },
    pink: { bg: '#500724', fg: '#FBCFE8' },
  },
};

/** shadcn radius scale from one base (0.625rem = 10px). */
const RADIUS = 10;
export const radius = { sm: RADIUS - 4, md: RADIUS - 2, lg: RADIUS, xl: RADIUS + 4, full: 999 } as const;

/** Tailwind 4px spacing scale: space[4] = 16. */
export const space = { 0.5: 2, 1: 4, 1.5: 6, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

/** Tailwind text sizes (font-size / line-height). */
export const text = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  '2xl': { fontSize: 24, lineHeight: 32 },
  '3xl': { fontSize: 30, lineHeight: 36 },
} as const;
export type TextSize = keyof typeof text;

/** Minimum touch target in pt (WCAG 2.5.5, Apple HIG). Every control is at least this tall. */
export const TOUCH = 44;
export const MAX_CONTENT_WIDTH = 640;
/**
 * The floating 기록 추가: a 48pt round button with a 20pt glyph (above the 44pt touch minimum, small
 * enough to stay out of the way of row-end controls), and the app's only shadow (every
 * surface is flat), so it reads as above the page.
 */
export const FAB = { size: 48, icon: 20, shadow: '0px 3px 10px rgba(0, 0, 0, 0.22)' } as const;
/** Tailwind `tracking-tight`. */
export const TRACKING_TIGHT = -0.4;
