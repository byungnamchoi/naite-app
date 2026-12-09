// Converts the shadcn/ui "neutral" theme (https://ui.shadcn.com/docs/theming,
// fetched 2026-12-08) from oklch to hex for React Native. Rerun to audit
// src/ui/tokens.ts:  node scripts/shadcn-tokens.mjs

const theme = {
  light: {
    background: [1, 0, 0],
    foreground: [0.145, 0, 0],
    card: [1, 0, 0],
    'card-foreground': [0.145, 0, 0],
    popover: [1, 0, 0],
    'popover-foreground': [0.145, 0, 0],
    primary: [0.205, 0, 0],
    'primary-foreground': [0.985, 0, 0],
    secondary: [0.97, 0, 0],
    'secondary-foreground': [0.205, 0, 0],
    muted: [0.97, 0, 0],
    'muted-foreground': [0.556, 0, 0],
    accent: [0.97, 0, 0],
    'accent-foreground': [0.205, 0, 0],
    destructive: [0.577, 0.245, 27.325],
    border: [0.922, 0, 0],
    input: [0.922, 0, 0],
    ring: [0.708, 0, 0],
    'chart-1': [0.646, 0.222, 41.116],
    'chart-2': [0.6, 0.118, 184.704],
    'chart-3': [0.398, 0.07, 227.392],
    'chart-4': [0.828, 0.189, 84.429],
    'chart-5': [0.769, 0.188, 70.08],
  },
  dark: {
    background: [0.145, 0, 0],
    foreground: [0.985, 0, 0],
    card: [0.205, 0, 0],
    'card-foreground': [0.985, 0, 0],
    popover: [0.205, 0, 0],
    'popover-foreground': [0.985, 0, 0],
    primary: [0.922, 0, 0],
    'primary-foreground': [0.205, 0, 0],
    secondary: [0.269, 0, 0],
    'secondary-foreground': [0.985, 0, 0],
    muted: [0.269, 0, 0],
    'muted-foreground': [0.708, 0, 0],
    accent: [0.269, 0, 0],
    'accent-foreground': [0.985, 0, 0],
    destructive: [0.704, 0.191, 22.216],
    border: [1, 0, 0, 0.1],
    input: [1, 0, 0, 0.15],
    ring: [0.556, 0, 0],
    'chart-1': [0.488, 0.243, 264.376],
    'chart-2': [0.696, 0.17, 162.48],
    'chart-3': [0.769, 0.188, 70.08],
    'chart-4': [0.627, 0.265, 303.9],
    'chart-5': [0.645, 0.246, 16.439],
  },
};

function oklchToHex([L, C, h, alpha]) {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const hex = lin
    .map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
  return alpha === undefined ? `#${hex.toUpperCase()}` : `rgba(255,255,255,${alpha})`;
}

for (const [mode, tokens] of Object.entries(theme)) {
  console.log(`// ${mode}`);
  for (const [name, v] of Object.entries(tokens)) console.log(`${name}: ${oklchToHex(v)}`);
}
