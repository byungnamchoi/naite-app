import { describe, expect, it } from 'vitest';

import type { LockEvent, LockState } from './lock';
import { initialLockState, isLocked, lockTransition } from './lock';

const run = (start: LockState, events: LockEvent[]) => events.reduce(lockTransition, start);

describe('app lock', () => {
  it('starts locked on a cold start when enabled, and open when not', () => {
    expect(initialLockState(true)).toBe('locked');
    expect(initialLockState(false)).toBe('disabled');
  });

  it('unlocks only through a successful authentication', () => {
    expect(run('locked', ['authStart', 'authFail'])).toBe('locked');
    expect(run('locked', ['authSuccess'])).toBe('locked');
    expect(run('locked', ['authStart', 'authSuccess'])).toBe('unlocked');
  });

  it('locks again when the app goes to the background', () => {
    expect(run('unlocked', ['background'])).toBe('locked');
    expect(isLocked(run('unlocked', ['background']))).toBe(true);
  });

  it('cannot be disabled while locked, and ignores background when disabled', () => {
    expect(run('locked', ['disable'])).toBe('locked');
    expect(run('disabled', ['background'])).toBe('disabled');
    expect(run('disabled', ['enable', 'background'])).toBe('locked');
    expect(run('unlocked', ['disable'])).toBe('disabled');
  });
});
