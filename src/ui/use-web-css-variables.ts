import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Colors } from './tokens';

/**
 * Web only: publishes the color tokens as CSS custom properties with shadcn's
 * names (`--ring`, `--background`, ...) so global.css can style focus rings
 * and the page without repeating any value.
 */
export function useWebCssVariables(colors: Colors, scheme: 'light' | 'dark') {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = document.documentElement;
    for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--${name}`, value);
    root.style.colorScheme = scheme;
  }, [colors, scheme]);
}
