// A Node module hook so scripts can import the app's pure TypeScript modules (Node strips the
// types): '@/x' means src/x, and an import with no extension gets '.ts'. Modules that import
// React Native or JSX files still cannot run here; keep the ones scripts use pure.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../../src/', import.meta.url);

export async function resolve(specifier, context, next) {
  const fromTs = context.parentURL?.endsWith('.ts');
  const url = specifier.startsWith('@/')
    ? new URL(specifier.slice(2), SRC)
    : fromTs && specifier.startsWith('.')
      ? new URL(specifier, context.parentURL)
      : null;
  if (url && !/\.(ts|mjs|js|json)$/.test(url.pathname)) {
    const ts = new URL(`${url.href}.ts`);
    if (existsSync(fileURLToPath(ts))) return next(ts.href, context);
  }
  return next(url ? url.href : specifier, context);
}

// The app's modules are ES modules; saying so spares Node a failed CommonJS parse and a warning.
export async function load(url, context, next) {
  if (url.startsWith(SRC.href) && url.endsWith('.ts')) return next(url, { ...context, format: 'module-typescript' });
  return next(url, context);
}
