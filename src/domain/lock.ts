// App lock as a transition table. Unlisted events leave the state unchanged.

export type LockState = 'disabled' | 'locked' | 'authenticating' | 'unlocked';
export type LockEvent = 'enable' | 'disable' | 'background' | 'authStart' | 'authSuccess' | 'authFail';

const TRANSITIONS: Record<LockState, Partial<Record<LockEvent, LockState>>> = {
  disabled: { enable: 'unlocked' },
  unlocked: { background: 'locked', disable: 'disabled' },
  locked: { authStart: 'authenticating' },
  authenticating: { authSuccess: 'unlocked', authFail: 'locked' },
};

export const lockTransition = (state: LockState, event: LockEvent): LockState => TRANSITIONS[state][event] ?? state;

/** Cold start: locked when the user turned the lock on. */
export const initialLockState = (appLockEnabled: boolean): LockState => (appLockEnabled ? 'locked' : 'disabled');

/** Content must be covered in these states. */
export const isLocked = (state: LockState) => state === 'locked' || state === 'authenticating';
