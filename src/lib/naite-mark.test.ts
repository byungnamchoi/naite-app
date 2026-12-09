import { describe, expect, it } from 'vitest';

import type { MarkDetail, Point } from './naite-mark';
import { COMPACT_BELOW, markGeometry, MIN_MARK_SIZE, RING_STEPS } from './naite-mark';

const SIZES = [MIN_MARK_SIZE, 32, 48, 64, 95, 96, 120, 200, 512, 1024];
const DETAILS: MarkDetail[] = ['full', 'compact'];

/** Ray casting: is p strictly inside the closed polygon? */
function inside([px, py]: Point, poly: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function distToSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/** The closest an outline's points come to another outline. */
function gap(a: readonly Point[], b: readonly Point[]): number {
  let min = Infinity;
  for (const p of a) for (let i = 0; i < b.length; i++) min = Math.min(min, distToSegment(p, b[i], b[(i + 1) % b.length]));
  return min;
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const cross = (o: Point, p: Point, q: Point) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function outlinesCross(a: readonly Point[], b: readonly Point[]): boolean {
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) if (segmentsCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
  return false;
}

describe('naite mark geometry', () => {
  it('draws closed rings whose path data matches their points', () => {
    for (const detail of DETAILS)
      for (const size of SIZES) {
        const g = markGeometry(size, { detail });
        for (const ring of g.rings) {
          expect(ring.points).toHaveLength(RING_STEPS);
          expect(ring.d.startsWith('M')).toBe(true);
          expect(ring.d.endsWith('Z')).toBe(true);
          const parsed = ring.d
            .slice(1, -1)
            .split('L')
            .map((xy) => xy.split(',').map(Number));
          expect(parsed).toEqual(ring.points.map(([x, y]) => [x, y]));
          expect(ring.length).toBeGreaterThan(0);
        }
      }
  });

  it('keeps every stroke inside the box, with the margin asked for', () => {
    for (const detail of DETAILS)
      for (const size of SIZES)
        for (const margin of [0, 0.2]) {
          const g = markGeometry(size, { detail, margin });
          const lo = margin * size;
          const hi = size - margin * size;
          for (const ring of g.rings) {
            const half = ring.strokeWidth / 2;
            for (const [x, y] of ring.points) {
              expect(x - half).toBeGreaterThanOrEqual(lo);
              expect(y - half).toBeGreaterThanOrEqual(lo);
              expect(x + half).toBeLessThanOrEqual(hi);
              expect(y + half).toBeLessThanOrEqual(hi);
            }
          }
          const { cx, cy, r } = g.pith;
          expect(cx - r).toBeGreaterThan(lo);
          expect(cx + r).toBeLessThan(hi);
          expect(cy - r).toBeGreaterThan(lo);
          expect(cy + r).toBeLessThan(hi);
        }
  });

  it('nests the rings around the pith, from the inside out, without crossing', () => {
    for (const detail of DETAILS)
      for (const size of [48, 200, 1024]) {
        const g = markGeometry(size, { detail });
        expect(inside([g.pith.cx, g.pith.cy], g.rings[0].points)).toBe(true);
        for (let i = 0; i + 1 < g.rings.length; i++) {
          const inner = g.rings[i].points;
          const outer = g.rings[i + 1].points;
          expect(inner.every((p) => inside(p, outer))).toBe(true);
          expect(outlinesCross(inner, outer)).toBe(false);
        }
      }
  });

  it('at the detail chosen for its size, strokes never touch each other or the pith', () => {
    for (const size of SIZES) {
      const g = markGeometry(size);
      const first = g.rings[0];
      expect(gap([[g.pith.cx, g.pith.cy]], first.points)).toBeGreaterThan(g.pith.r + first.strokeWidth / 2);
      for (let i = 0; i + 1 < g.rings.length; i++) {
        const a = g.rings[i];
        const b = g.rings[i + 1];
        expect(gap(a.points, b.points)).toBeGreaterThan((a.strokeWidth + b.strokeWidth) / 2);
      }
    }
  });

  it('marks the outer ring as bark, drawn heavier', () => {
    for (const detail of DETAILS) {
      const g = markGeometry(200, { detail });
      expect(g.rings.map((r) => r.bark)).toEqual(g.rings.map((_, i) => i === g.rings.length - 1));
      expect(g.rings.at(-1)!.strokeWidth).toBeGreaterThan(g.rings[0].strokeWidth);
    }
    expect(markGeometry(200, { detail: 'full' }).rings).toHaveLength(8);
    expect(markGeometry(200, { detail: 'compact' }).rings).toHaveLength(4);
  });

  it('uses the compact drawing below its threshold, and gives the same answer every time', () => {
    expect(markGeometry(COMPACT_BELOW - 1).detail).toBe('compact');
    expect(markGeometry(COMPACT_BELOW).detail).toBe('full');
    expect(markGeometry(120)).toEqual(markGeometry(120));
  });

  it('puts the pith off-centre, as in a real log', () => {
    const g = markGeometry(200);
    expect(Math.hypot(g.pith.cx - 100, g.pith.cy - 100)).toBeGreaterThan(5);
  });
});
