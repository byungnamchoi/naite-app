// Draws the app icon, the Android adaptive icon layers, the light and dark splash images and the
// web favicon from the 나이테 mark (src/lib/naite-mark.ts) and the theme colors
// (src/ui/tokens.ts), into assets/images. Rerun after changing either:
//
//   node scripts/build-icons.mjs        (Node 22.18 or later: it imports the TypeScript directly)
//
// No image library: each ring is a polyline, so every pixel's coverage is its distance to the
// nearest stroke (one pixel of anti-aliasing), and the PNG is written with node:zlib.

import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const { markGeometry } = await import('../src/lib/naite-mark.ts');
const { themes } = await import('../src/ui/tokens.ts');

const OUT = new URL('../assets/images/', import.meta.url);

/**
 * What Expo needs, and why each looks the way it does.
 * - icon: iOS and the store; opaque (App Store icons may not have alpha). iOS rounds the corners,
 *   so the mark keeps a fifth of the width clear on each side. Seen at 40–60pt, so `compact`.
 * - android-icon-*: adaptive icon layers on a 108dp canvas whose visible part is the middle 72dp
 *   and may be cut to a circle; the mark stays inside the middle 54% (the background is a color).
 *   The monochrome layer is the same shape in white: Android tints it.
 * - splash-icon(-dark): drawn large on the launch screen (imageWidth in app.json), so `full`,
 *   transparent on the splash background color.
 * - favicon: drawn at 48px directly rather than shrunk from the icon, on the light background so
 *   it shows on dark browser tabs too.
 */
const IMAGES = [
  { file: 'icon.png', size: 1024, detail: 'compact', margin: 0.2, fg: 'light.foreground', bg: 'light.background' },
  { file: 'android-icon-foreground.png', size: 1024, detail: 'compact', margin: 0.23, fg: 'light.foreground', bg: null },
  { file: 'android-icon-monochrome.png', size: 1024, detail: 'compact', margin: 0.23, fg: '#FFFFFF', bg: null },
  { file: 'splash-icon.png', size: 600, detail: 'full', margin: 0, fg: 'light.foreground', bg: null },
  { file: 'splash-icon-dark.png', size: 600, detail: 'full', margin: 0, fg: 'dark.foreground', bg: null },
  { file: 'favicon.png', size: 48, detail: 'compact', margin: 0.04, fg: 'light.foreground', bg: 'light.background' },
];

function color(ref) {
  const hex = ref.startsWith('#') ? ref : themes[ref.split('.')[0]][ref.split('.')[1]];
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Coverage (0–1) of every pixel by the mark's strokes and pith. */
function coverage(g) {
  const n = g.size;
  const cov = new Float32Array(n * n);
  const stamp = (x0, y0, x1, y1, pixel) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(n - 1, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(n - 1, Math.ceil(x1)); x++) {
        const c = pixel(x + 0.5, y + 0.5);
        if (c > cov[y * n + x]) cov[y * n + x] = c;
      }
  };
  for (const ring of g.rings) {
    const h = ring.strokeWidth / 2;
    const pts = ring.points;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      const vx = bx - ax;
      const vy = by - ay;
      const len2 = vx * vx + vy * vy || 1;
      stamp(Math.min(ax, bx) - h - 1, Math.min(ay, by) - h - 1, Math.max(ax, bx) + h + 1, Math.max(ay, by) + h + 1, (px, py) => {
        const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
        const d = Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
        return Math.max(0, Math.min(1, h + 0.5 - d));
      });
    }
  }
  const { cx, cy, r } = g.pith;
  stamp(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, (px, py) => Math.max(0, Math.min(1, r + 0.5 - Math.hypot(px - cx, py - cy))));
  return cov;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

/** An 8-bit PNG: RGB when there is a background, RGBA (color with coverage as alpha) when not. */
function png(size, cov, fg, bg) {
  const channels = bg ? 3 : 4;
  const stride = size * channels + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const c = cov[y * size + x];
      const o = y * stride + 1 + x * channels;
      for (let k = 0; k < 3; k++) raw[o + k] = bg ? Math.round(bg[k] + (fg[k] - bg[k]) * c) : fg[k];
      if (!bg) raw[o + 3] = Math.round(c * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = bg ? 2 : 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const image of IMAGES) {
  const g = markGeometry(image.size, { detail: image.detail, margin: image.margin });
  const bytes = png(image.size, coverage(g), color(image.fg), image.bg ? color(image.bg) : null);
  writeFileSync(new URL(image.file, OUT), bytes);
  console.log(`${image.file}  ${image.size}×${image.size}  ${image.detail}  ${(bytes.length / 1024).toFixed(1)} KB`);
}
