import { describe, expect, it } from 'vitest';

import type { Colors } from './tokens';
import { TAG_COLOR_KEYS } from '@/domain/categories';

import { TAG_COLORS, TEXT_ON, themes } from './tokens';

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('WCAG contrast of design tokens', () => {
  it('computes ratios correctly (reference: #767676 on white is 4.54:1)', () => {
    expect(contrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrast('#737373', '#F5F5F5')).toBeLessThan(4.5);
  });

  for (const [mode, c] of Object.entries(themes) as [string, Colors][]) {
    it(`${mode}: every text token reaches 4.5:1 on each surface it is used on`, () => {
      const failures = Object.entries(TEXT_ON).flatMap(([fg, surfaces]) =>
        (surfaces ?? [])
          .map((bg) => ({ pair: `${fg} on ${bg}`, ratio: Number(contrast(c[fg as keyof Colors], c[bg]).toFixed(2)) }))
          .filter((r) => r.ratio < 4.5),
      );
      expect(failures).toEqual([]);
    });

    it(`${mode}: every tag color pair reaches 4.5:1, and the palette covers every tag color`, () => {
      const palette = TAG_COLORS[mode as 'light' | 'dark'];
      expect(Object.keys(palette).sort()).toEqual([...TAG_COLOR_KEYS].sort());
      const failures = Object.entries(palette)
        .map(([key, p]) => ({ key, ratio: Number(contrast(p.fg, p.bg).toFixed(2)) }))
        .filter((r) => r.ratio < 4.5);
      expect(failures).toEqual([]);
    });

    it(`${mode}: the focus ring reaches 3:1 on background and card (WCAG 1.4.11)`, () => {
      expect(contrast(c.ring, c.background)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.ring, c.card)).toBeGreaterThanOrEqual(3);
    });
  }
});
