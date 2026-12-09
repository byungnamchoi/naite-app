import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Mirrors tsconfig "paths": @/assets/* → assets/*, @/* → src/*.
const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/assets\//, replacement: `${dir('./assets')}/` },
      { find: /^@\//, replacement: `${dir('./src')}/` },
    ],
  },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
