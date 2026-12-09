/** Bar with a 4px rounded data end (top) and a square base on the axis. */
export function barPath(x: number, y: number, w: number, h: number, roundTop: boolean): string {
  if (h <= 0 || w <= 0) return '';
  const r = roundTop ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** Rounds an axis maximum up to 1, 2, 2.5 or 5 × 10^k. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * p >= v) ?? 10;
  return step * p;
}

export function linePath(points: readonly { x: number; y: number }[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/** `#RRGGBB` + alpha → `#RRGGBBAA`. */
export const withAlpha = (hex: string, alpha: number) =>
  `${hex}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')}`;

/**
 * Label positions for a column of labels (top to bottom) at `ys`: at least `gap` apart, inside
 * `[top, bottom]`. Pushed down where they crowd, then back up from `bottom`, so the last one never
 * runs into what is below the plot (the year axis).
 */
export function stackLabels(ys: readonly number[], gap: number, top: number, bottom: number): number[] {
  const out = ys.map((y) => Math.min(Math.max(y, top), bottom));
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i], i === out.length - 1 ? bottom : out[i + 1] - gap);
  return out;
}
