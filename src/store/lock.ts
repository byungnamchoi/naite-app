import { Platform } from 'react-native';
import { create } from 'zustand';

import type { LockEvent, LockState } from '@/domain/lock';
import { initialLockState, lockTransition } from '@/domain/lock';
import type { AuthResult } from '@/services/auth';
import { authenticate } from '@/services/auth';
import { ko } from '@/strings/ko';

import { useLedger } from './ledger';

/** Runtime lock state. Never persisted: every cold start begins from the user's setting. */
export const useLock = create<{ state: LockState; send: (event: LockEvent) => void }>((set) => ({
  state: 'disabled',
  send: (event) => set((s) => ({ state: lockTransition(s.state, event) })),
}));

// Decide the cold-start state the moment the saved settings arrive, before the first frame.
useLedger.subscribe((s, prev) => {
  if (s.hydrated && !prev.hydrated) {
    useLock.setState({ state: initialLockState(Platform.OS !== 'web' && s.settings.appLock) });
  }
});

export async function unlock(): Promise<AuthResult | null> {
  const { state, send } = useLock.getState();
  if (state !== 'locked') return null;
  send('authStart');
  const result = await authenticate(ko.lock.reason, ko.common.cancel);
  if (result === 'failed') {
    send('authFail');
    return result;
  }
  send('authSuccess');
  // The device lost its passcode/biometrics: the app lock cannot work, so turn it off.
  if (result === 'unavailable') disableLock();
  return result;
}

/** Turning the lock on requires proving the user can unlock it. */
export async function enableLock(): Promise<AuthResult> {
  const result = await authenticate(ko.lock.reason, ko.common.cancel);
  if (result === 'success') {
    useLock.getState().send('enable');
    useLedger.getState().updateSettings({ appLock: true });
  }
  return result;
}

export function disableLock() {
  useLock.getState().send('disable');
  useLedger.getState().updateSettings({ appLock: false });
}
