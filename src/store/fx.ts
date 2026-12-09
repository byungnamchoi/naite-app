import { create } from 'zustand';

import { CAN } from '@/config/data-sources';
import { autoFxOn, fxRefreshDue } from '@/domain/fx';
import { fxClient } from '@/services/prices/clients';
import type { PriceErrorKind } from '@/services/prices/provider';
import { PriceError } from '@/services/prices/provider';

import { useLedger } from './ledger';

/** The last try at reference rates in this session: asking, failed (the last good rates stay), or neither. */
export type FxStatus = { state: 'idle' } | { state: 'loading' } | { state: 'failed'; reason: PriceErrorKind };

export const useFxStatus = create<{ status: FxStatus }>(() => ({ status: { state: 'idle' } }));

/** When this session last asked, for the retry wait (fxRefreshDue). */
let lastTry: number | null = null;

/**
 * Asks for reference rates when automatic rates are on: when they are due (fxRefreshDue), or
 * now with `force` (새로고침). Off, or a build without a rate source, makes no request at all.
 * A result that arrives after the user turned them off is dropped.
 */
export async function refreshFx({ force = false } = {}): Promise<void> {
  const { hydrated, fx, settings } = useLedger.getState();
  const client = fxClient;
  if (!client || !hydrated || !autoFxOn(settings, CAN.fetchFx)) return;
  if (useFxStatus.getState().status.state === 'loading') return;
  const now = Date.now();
  if (!force && !fxRefreshDue(fx, lastTry, now)) return;
  lastTry = now;
  useFxStatus.setState({ status: { state: 'loading' } });
  try {
    const snapshot = await client.rates();
    if (autoFxOn(useLedger.getState().settings, CAN.fetchFx)) useLedger.getState().setFx(snapshot);
    useFxStatus.setState({ status: { state: 'idle' } });
  } catch (e) {
    useFxStatus.setState({ status: { state: 'failed', reason: e instanceof PriceError ? e.kind : 'network' } });
  }
}
