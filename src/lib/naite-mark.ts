// The 나이테 mark: a sawn log's cross-section drawn in lines. Rings are not perfect circles: the
// gaps between them vary, the pith sits off-centre, and the outer rings wobble more. One
// function turns that drawing into coordinates for a given pixel size; NaiteMark, Loader and
// scripts/build-icons.mjs (app icon, splash, favicon) all draw from it.
//
// Pure TypeScript without imports, so Node can load it directly (type stripping).

/** Ring radii in the 200-unit drawing, pith outward; the last ring is the bark. */
const WOOD = [9, 18, 30, 39, 52, 61, 74, 85] as const;
/** The pith's offset from the drawing's centre: a log's centre is rarely in the middle. */
const PITH = [-9, 6.5] as const;
const OUTER = WOOD[WOOD.length - 1];
/** Each ring is drawn a little outside its radius, as in the approved sketch. */
const RING_OFFSET = 4;
/** Points per ring: smooth at icon size, cheap to animate. */
export const RING_STEPS = 180;

/**
 * full: all eight rings with hairline strokes, for a mark drawn large.
 * compact: every other ring with heavy strokes, so the mark still reads at 48px.
 */
export type MarkDetail = 'full' | 'compact';

/** Ring indexes into WOOD, and stroke widths in units of the drawing (1/200 of its width). */
const DETAIL: Record<MarkDetail, { rings: readonly number[]; ring: number; bark: number; pith: number }> = {
  full: { rings: [0, 1, 2, 3, 4, 5, 6, 7], ring: 1.5, bark: 3, pith: 1.8 },
  compact: { rings: [1, 3, 5, 7], ring: 7, bark: 11, pith: 6.5 },
};

/** Below this box size the full drawing turns to mush, so `compact` is the default. */
export const COMPACT_BELOW = 96;
/** The smallest size the mark is drawn for: below it the pith dot meets the first ring. */
export const MIN_MARK_SIZE = 24;
/** Strokes never get thinner than this many pixels, however small the mark. */
const MIN_STROKE = { ring: 1, bark: 1.5, pith: 1.25 } as const;

export type Point = readonly [number, number];

export type MarkRing = {
  /** SVG path data: a closed polyline (M … L … Z). */
  d: string;
  /** The ring's outline as points, in drawing order; the path closes back to the first. */
  points: readonly Point[];
  /** Perimeter in pixels, for drawing the ring in with a stroke dash. */
  length: number;
  strokeWidth: number;
  bark: boolean;
};

export type MarkGeometry = {
  size: number;
  detail: MarkDetail;
  /** Pith outward; the last is the bark. */
  rings: readonly MarkRing[];
  pith: { cx: number; cy: number; r: number };
};

/** One ring of the 200-unit drawing, centred between the pith (inside) and the middle (outside). */
function ringPoints(radius: number): Point[] {
  const k = radius / OUTER;
  const cx = 100 + PITH[0] * (1 - k);
  const cy = 100 + PITH[1] * (1 - k);
  const points: Point[] = [];
  for (let s = 0; s < RING_STEPS; s++) {
    const a = (s / RING_STEPS) * 2 * Math.PI;
    const wobble =
      1 + k * (0.075 * Math.sin(a + 0.6) + 0.05 * Math.sin(2 * a + 2.1) + 0.03 * Math.sin(3 * a + 4.0) + 0.018 * Math.sin(5 * a + 1.3));
    points.push([cx + radius * wobble * Math.sin(a), cy - radius * wobble * 0.94 * Math.cos(a)]);
  }
  return points;
}

const round = (n: number) => Math.round(n * 100) / 100;

function perimeter(points: readonly Point[]): number {
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    length += Math.hypot(x2 - x1, y2 - y1);
  }
  return length;
}

/**
 * The mark fitted into a `size` × `size` box: strokes included, nothing touches the edge.
 * `margin` is extra space on every side as a fraction of the size (an icon's safe area).
 */
export function markGeometry(size: number, options: { detail?: MarkDetail; margin?: number } = {}): MarkGeometry {
  const detail = options.detail ?? (size < COMPACT_BELOW ? 'compact' : 'full');
  const spec = DETAIL[detail];
  const margin = options.margin ?? 0.04;
  // Strokes follow the drawing, not the box: a wider margin gives a smaller mark, not a bolder one.
  const unit = (size * (1 - 2 * margin)) / 200;
  const ringWidth = Math.max(spec.ring * unit, MIN_STROKE.ring);
  const barkWidth = Math.max(spec.bark * unit, MIN_STROKE.bark);
  const pithRadius = Math.max(spec.pith * unit, MIN_STROKE.pith);

  const raw = spec.rings.map((i) => ringPoints(WOOD[i] + RING_OFFSET));
  const pith: Point = [100 + PITH[0], 100 + PITH[1]];

  // Fit the drawing's bounding box, plus half the bark stroke, inside the margin; centre it.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of raw)
    for (const [x, y] of ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  const pad = margin * size + barkWidth / 2 + 0.5;
  const scale = (size - 2 * pad) / Math.max(maxX - minX, maxY - minY);
  const dx = (size - (maxX - minX) * scale) / 2 - minX * scale;
  const dy = (size - (maxY - minY) * scale) / 2 - minY * scale;
  const place = ([x, y]: Point): Point => [round(x * scale + dx), round(y * scale + dy)];

  const rings = raw.map((ring, i): MarkRing => {
    const points = ring.map(place);
    const bark = i === raw.length - 1;
    return {
      d: `M${points.map(([x, y]) => `${x},${y}`).join('L')}Z`,
      points,
      length: perimeter(points),
      strokeWidth: bark ? barkWidth : ringWidth,
      bark,
    };
  });
  const [cx, cy] = place(pith);
  return { size, detail, rings, pith: { cx, cy, r: pithRadius } };
}
