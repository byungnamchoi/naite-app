import { useEffect, useState } from 'react';

import { onKdfProgress } from '@/services/backup-crypto';

/** How far the password's key derivation is (0–1, whole percent steps) while `active`; null before the first step. */
export function useKdfProgress(active: boolean): number | null {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const stop = onKdfProgress((f) => setValue((v) => (v !== null && Math.floor(v * 100) === Math.floor(f * 100) ? v : f)));
    return () => {
      stop();
      setValue(null);
    };
  }, [active]);
  return active ? value : null;
}
