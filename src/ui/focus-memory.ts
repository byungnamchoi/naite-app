import { Platform } from 'react-native';

// Web only. Remembers the last focused element so a sheet can hand focus back to
// the control that opened it: navigation blurs that control before the sheet
// mounts, and sheet routes load lazily, so the root layout starts this at boot.
let last: HTMLElement | null = null;
let started = false;

export function startFocusMemory() {
  if (started || Platform.OS !== 'web' || typeof document === 'undefined') return;
  started = true;
  document.addEventListener('focusin', (e) => (last = e.target instanceof HTMLElement ? e.target : null), true);
}

export const lastFocused = () => last;
